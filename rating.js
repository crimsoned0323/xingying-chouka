(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HoshiRating = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const METRICS = [
    { key: 'pageviews365', label: '近 365 天百科浏览量', weight: 0.65 },
    { key: 'languageCount', label: '百科版本数', weight: 0.25 },
    { key: 'careerYears', label: '公开演艺跨度', weight: 0.10 }
  ];
  const THRESHOLDS = [
    { rarity: 'UR', minimumPercentile: 98, label: '前 2%' },
    { rarity: 'SSR', minimumPercentile: 90, label: '接下来的 8%' },
    { rarity: 'SR', minimumPercentile: 70, label: '接下来的 20%' },
    { rarity: 'R', minimumPercentile: 40, label: '接下来的 30%' },
    { rarity: 'N', minimumPercentile: 0, label: '其余 40%' }
  ];
  function deepFreeze(value) {
    Object.values(value).forEach(item => {
      if (item && typeof item === 'object') deepFreeze(item);
    });
    return Object.freeze(value);
  }
  const metadata = deepFreeze({
    version: '1.0.0',
    title: '公开资料收藏评级',
    metrics: METRICS,
    thresholds: THRESHOLDS,
    eligibility: '至少两项非负有限数值，且包含百科浏览量或百科版本数；零是有效数据，缺失值不按零计算。',
    normalization: '仅在符合评级条件的样本中逐指标取 log1p，再用经验百分位归一化。相同值采用平均名次；只有一个值或全部相同时计 50 分。',
    weighting: '按已有指标的权重之和重新归一化，综合得分范围为 0 至 100。',
    ranking: '综合分保留六位小数后使用降序竞争排名，同分同名次。百分位用同分平均名次计算，越高越好；只有一条合格记录时为 50。',
    ties: '同分同档；因此各档实际数量可能偏离目标比例，小样本中部分档位可能为空。',
    confidence: 'confidence 是有效指标权重之和（0 至 1），只反映资料完整度，不代表统计置信概率；coverage 是有效指标数除以 3。',
    unranked: '不符合条件时 rarity 为 UNRATED，score、rank、percentile 为 null，不参与评级分布。',
    scope: '评级只相对于本次传入的合格样本，不代表整个行业的排名。',
    disclaimer: '百科资料只是游戏评级代理，不代表业务销量、颜值、演技、人格或个人价值。公开演艺跨度包含首尾年份，未扣除休业期；泛演艺起始年不一定是AV出道年。缺失资料保留为空。'
  });

  const isValue = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const round = value => Math.round(value * 1000000) / 1000000;

  // Midrank percentiles are bounded and prevent an extreme view count from
  // dominating every other metric. Map keys preserve ties without row-order bias.
  function percentileMap(values) {
    const sorted = values.slice().sort((a, b) => a - b);
    const result = new Map();
    for (let begin = 0; begin < sorted.length;) {
      let end = begin + 1;
      while (end < sorted.length && sorted[end] === sorted[begin]) end++;
      const percentile = sorted.length < 2 ? 50 : ((begin + end - 1) / 2) / (sorted.length - 1) * 100;
      result.set(sorted[begin], percentile);
      begin = end;
    }
    return result;
  }

  function rate(people) {
    if (!Array.isArray(people)) throw new TypeError('HoshiRating.rate expects an array of people.');
    const prepared = people.map(person => {
      if (!person || typeof person !== 'object' || Array.isArray(person)) {
        throw new TypeError('Each person must be an object.');
      }
      const metrics = person.metrics && typeof person.metrics === 'object' ? person.metrics : {};
      const valid = METRICS.filter(metric => isValue(metrics[metric.key]));
      const weight = valid.reduce((total, metric) => total + metric.weight, 0);
      const eligible = valid.length >= 2 && (isValue(metrics.pageviews365) || isValue(metrics.languageCount));
      return { person, metrics, valid, weight, eligible };
    });
    const eligible = prepared.filter(item => item.eligible);
    const distributions = Object.fromEntries(METRICS.map(metric => [metric.key, percentileMap(
      eligible.filter(item => isValue(item.metrics[metric.key])).map(item => Math.log1p(item.metrics[metric.key]))
    )]));

    const results = prepared.map(item => {
      let weightedSum = 0;
      const components = {};
      METRICS.forEach(metric => {
        const available = isValue(item.metrics[metric.key]);
        const componentScore = item.eligible && available
          ? distributions[metric.key].get(Math.log1p(item.metrics[metric.key])) : null;
        const effectiveWeight = item.eligible && available ? metric.weight / item.weight : 0;
        const contribution = componentScore === null ? null : componentScore * effectiveWeight;
        if (contribution !== null) weightedSum += contribution;
        components[metric.key] = {
          label: metric.label,
          value: available ? item.metrics[metric.key] : null,
          available,
          weight: metric.weight,
          effectiveWeight: round(effectiveWeight),
          score: componentScore === null ? null : round(componentScore),
          contribution: contribution === null ? null : round(contribution)
        };
      });
      return {
        ...item.person,
        eligible: item.eligible,
        score: item.eligible ? round(Math.max(0, Math.min(100, weightedSum))) : null,
        confidence: round(item.weight),
        coverage: round(item.valid.length / METRICS.length),
        components,
        rank: null,
        percentile: null,
        rarity: 'UNRATED',
        reason: item.eligible ? null : '资料不足：至少需要两项有效指标，且包含百科浏览量或百科版本数。'
      };
    });
    const scores = results.filter(item => item.eligible).map(item => item.score);
    const scorePercentiles = percentileMap(scores);
    const descending = scores.slice().sort((a, b) => b - a);
    const ranks = new Map();
    descending.forEach((score, index) => {
      if (!ranks.has(score)) ranks.set(score, index + 1);
    });
    results.forEach(item => {
      if (!item.eligible) return;
      const percentile = scorePercentiles.get(item.score);
      item.rank = ranks.get(item.score);
      item.percentile = round(percentile);
      item.rarity = THRESHOLDS.find(tier => percentile >= tier.minimumPercentile).rarity;
    });
    return results;
  }

  return Object.freeze({ rate, metadata });
});
