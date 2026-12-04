// MyCustomizations.js
// 本地自定义逻辑，在远程脚本的 main() 之后执行
// 注意：不要定义 main 函数，否则会与远程脚本冲突（build.js 会报错）

function alignDnsToSingbox(config) {
  config.dns = config.dns || {};

  // ===== 1. 国内/国外通用解析池（全部使用国内可达的 DoH，避免握手超时） =====
  // 默认及国内使用腾讯 Public DNS
  const CN_DNS = [
    '119.29.29.29',
    '2402:4e00::',
    '2402:4e00:1::',
    'https://doh.pub/dns-query'
  ];

  // 针对非 CN 域名（geolocation-!cn）也使用国内 DoH。
  // 在 Fake-IP 模式下，这能最快拿到结果，且国内 DoH 返回的 IP 往往已经过 CDN 优化。
  const TRUST_DNS = [
    'https://doh.pub/dns-query',
    'https://dns.alidns.com/dns-query'
  ];

  // ===== 2. 基础 DNS 模式 =====
  config.dns['enhanced-mode'] = 'fake-ip';
  
  // 核心修复：关闭 respect-rules。
  // 避免 Clash 强制将发往 1.1.1.1 / 8.8.8.8 的 DNS 请求塞进代理隧道，
  // 导致因为节点到公共 DNS 不通而报 context deadline exceeded 超时。
  config.dns['respect-rules'] = false;

  // 默认 nameserver 全局兜底
  config.dns.nameserver = [...CN_DNS];

  // ===== 3. 精准分流策略 =====
  const policy = config.dns['nameserver-policy'] || {};
  policy['geosite:cn'] = [...CN_DNS];
  policy['geosite:geolocation-!cn'] = [...TRUST_DNS];
  config.dns['nameserver-policy'] = policy;

  // ===== 4. 节点域名解析（防死循环） =====
  // 必须明确指定直连 DNS 来解析代理节点的域名（如 xxx.xyz），
  // 否则可能触发“要解析节点需连代理，连代理需解析节点”的死锁。
  config.dns['proxy-server-nameserver'] = [
    '119.29.29.29',
    '223.5.5.5'
  ];

  // ===== 5. 彻底清空 fallback =====
  // 在有了 nameserver-policy 精准指派和国内 DoH 后，fallback 已无意义，
  // 清空它可以消除并发竞速带来的不确定性。
  config.dns.fallback = [];
  config.dns['fallback-filter'] = { geoip: false };

  return config;
}

function applyCustomizations(config) {
  config.dns = config.dns || {};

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

  // ===== 整合：直接调用最终的 DNS 对齐逻辑 =====
  // 移除了原有的去重逻辑，因为 alignDnsToSingbox 会全量且精准地接管 DNS 设置。
  alignDnsToSingbox(config);

  return config;
}
