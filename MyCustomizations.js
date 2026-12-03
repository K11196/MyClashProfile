// MyCustomizations.js
// 本地自定义逻辑，在远程脚本的 main() 之后执行
// 注意：不要定义 main 函数，否则会与远程脚本冲突（build.js 会报错）

function alignDnsToSingbox(config) {
  // ===== DNS 对齐逻辑（源自 Sing-box realip 方案的思路） =====
  config.dns = config.dns || {};

  // 国内 DNS：直连使用，快且准
  const CN_DNS = ['114.114.114.114', '223.5.5.5'];

  // 国外 DNS：干净、无污染，但必须经代理访问
  const TRUST_DNS = [
    'https://1.1.1.1/dns-query',
    'https://dns.google/dns-query',
    'tls://8.8.8.8:853'
  ];

  // 1. 保持 fake-ip 模式（不切换到 realip，避免兼容性问题）
  config.dns['enhanced-mode'] = 'fake-ip';

  // 2. 核心改动：DNS 连接本身遵循规则分流
  //    发往 TRUST_DNS 的查询会走代理隧道，避免直连被阻断
  config.dns['respect-rules'] = true;

  // 3. 默认 nameserver 使用国内 DNS（保守策略）
  config.dns.nameserver = [...CN_DNS];

  // 4. 按 geosite 分流（核心策略）
  const policy = config.dns['nameserver-policy'] || {};
  policy['geosite:cn'] = [...CN_DNS];
  policy['geosite:geolocation-!cn'] = [...TRUST_DNS];
  config.dns['nameserver-policy'] = policy;

  // 5. 节点域名解析必须走国内直连，打破循环依赖
  config.dns['proxy-server-nameserver'] = [...CN_DNS];

  // 6. 关闭 fallback 并发查询，交由 policy 精准分流
  config.dns.fallback = [];
  config.dns['fallback-filter'] = { geoip: false };

  // 7. 保留原有的 fake-ip-filter（不覆盖，仅确保其存在）
  //    原配置中的 fake-ip-filter 仍然有效，用于避开 NTP/STUN/流媒体等
  //    此处不做修改。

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
