// MyCustomizations.js
// 本地自定义逻辑，在远程脚本的 main() 之后执行
// 注意：不要定义 main 函数，否则会与远程脚本冲突（build.js 会报错）

function alignDnsToSingbox(config) {
  config.dns = config.dns || {};

  // ===== 国内 DNS：全面接管为腾讯 Public DNS（IPv4 + IPv6） =====
  // 官方免费版地址：
  // IPv4: 119.29.29.29
  // IPv6: 2402:4e00:: 和 2402:4e00:1::
  // DoH : https://doh.pub/dns-query
  // DoT : dot.pub
  const CN_DNS = [
    '119.29.29.29',
    '2402:4e00::',
    '2402:4e00:1::',
    'https://doh.pub/dns-query'
  ];

  // 国外 DNS：保持不变（经代理隧道解析）
  const TRUST_DNS = [
    'https://1.1.1.1/dns-query',
    'https://dns.google/dns-query',
    'tls://8.8.8.8:853'
  ];

  config.dns['enhanced-mode'] = 'fake-ip';
  config.dns['respect-rules'] = true;

  // 默认 nameserver 也全部使用腾讯 DNS
  config.dns.nameserver = [...CN_DNS];

  const policy = config.dns['nameserver-policy'] || {};
  policy['geosite:cn'] = [...CN_DNS];
  policy['geosite:geolocation-!cn'] = [...TRUST_DNS];
  config.dns['nameserver-policy'] = policy;

  // 节点域名解析同样走腾讯 DNS，打破循环依赖
  config.dns['proxy-server-nameserver'] = [...CN_DNS];

  // ===== 核心改动：彻底清空 fallback =====
  // 在 nameserver-policy 已经按 geosite 精准分流的前提下，
  // fallback 的并发查询与污染纠错机制已属多余，且是解析不确定性的主要来源。
  config.dns.fallback = [];
  config.dns['fallback-filter'] = { geoip: false };
  console.log("!!! DNS 修改结果: fallback = ", JSON.stringify(config.dns.fallback), " nameserver = ", JSON.stringify(config.dns.nameserver));
  return config;
}

function applyCustomizations(config) {
  // ===== 原有逻辑：DNS nameserver 置顶 + 去重 =====
  config.dns = config.dns || {};
  const customDns = ['119.29.29.29', '2402:4e00::', '2402:4e00:1::'];
  const originalNameserver = Array.isArray(config.dns.nameserver)
    ? config.dns.nameserver
    : [];
  config.dns.nameserver = Array.from(
    new Set([...customDns, ...originalNameserver])
  );

  // ===== 原有逻辑：fake-ip-range6 为空则设为 2001:2::/64 =====
  const v6 = config.dns['fake-ip-range6'];
  if (v6 === undefined || v6 === null || String(v6).trim() === '') {
    config.dns['fake-ip-range6'] = '2001:2::/64';
  }

  // ===== 原有逻辑：rules 前置迅雷直连规则 =====
  config.rules = config.rules || [];
  const customRules = [
    'PROCESS-NAME,DownloadSDKServer.exe,DIRECT',
    'PROCESS-NAME,thunder.exe,DIRECT',
    'PROCESS-NAME,Thunder.exe,DIRECT'
  ];
  config.rules = [...customRules, ...config.rules];

  // ===== 新增：DNS 对齐逻辑（必须在最后调用，覆盖前面的默认设置） =====
  alignDnsToSingbox(config);

  return config;
}
