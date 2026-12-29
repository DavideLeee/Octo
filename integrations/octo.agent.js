// Magpie agent entry. The local gateway and the direct provider never share credentials.
export const agent = {
  id: "octo",
  name: "Octo",
  dir: "~/Library/Application Support/Octo/Projects",
  config: "~/Library/Application Support/Octo/magpie.json",
  model: "model",
  ua: ["octo-desktop"],
  notice: "在 Octo 的模型设置中选择 Magpie 并读取配置。切换已有项目时先暂停。",
};
export function connect({ gateway }) {
  return { base: gateway.v1, key: gateway.key };
}
