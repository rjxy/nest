/**
 * INQUIRER 提供者模块
 *
 * 定义 INQUIRER 的默认提供者配置。
 * INQUIRER 是一个瞬态提供者，其值由注入器在运行时动态设置。
 *
 * @example
 * ```typescript
 * // INQUIRER 提供者会自动注册到每个模块
 * // 在运行时，注入器会将 INQUIRER 的值设置为请求者实例
 *
 * @Injectable({ scope: Scope.TRANSIENT })
 * class MyTransientService {
 *   constructor(@Inject(INQUIRER) private parent: object) {
 *     // parent 是请求此服务的组件实例
 *   }
 * }
 * ```
 *
 * @module
 */

import { Provider, Scope } from '@nestjs/common';
import { INQUIRER } from './inquirer-constants';

/**
 * 空操作函数
 * 实际的 INQUIRER 值由注入器在运行时设置
 */
const noop = () => {};

/**
 * INQUIRER 提供者定义
 *
 * 配置说明：
 * - provide: INQUIRER 令牌
 * - scope: TRANSIENT（每次注入都创建新实例）
 * - useFactory: 空操作（值由注入器动态设置）
 *
 * @example
 * ```typescript
 * // 在内部核心模块中注册
 * @Module({
 *   providers: [inquirerProvider]
 * })
 * class InternalCoreModule {}
 *
 * // 注入器会在解析依赖时设置实际值
 * // 伪代码示例：
 * if (this.isInquirer(param, parentInquirer)) {
 *   return parentInquirer.instance;
 * }
 * ```
 */
export const inquirerProvider: Provider = {
  provide: INQUIRER,
  scope: Scope.TRANSIENT,
  useFactory: noop,
};
