/**
 * 请求提供者定义
 *
 * 本文件定义了请求作用域的 REQUEST 提供者。
 * 这个提供者允许在请求作用域的服务中注入当前请求对象。
 *
 * @module router/request/request-providers
 */

import { Provider, Scope } from '@nestjs/common';
import { REQUEST } from './request-constants';

/**
 * 空操作函数
 *
 * 作为 REQUEST 提供者的占位工厂函数。
 * 实际的请求对象会在运行时由框架动态注入，替换这个占位值。
 */
const noop = () => {};

/**
 * 请求对象提供者
 *
 * 定义了 REQUEST 令牌的提供者配置。这是一个请求作用域的提供者，
 * 每个请求都会创建新的实例，实际值由框架在请求处理时动态设置。
 *
 * @constant requestProvider
 *
 * @example
 * ```typescript
 * // 提供者的工作原理：
 *
 * // 1. 模块初始化时，requestProvider 被注册
 * @Module({
 *   providers: [requestProvider],
 * })
 * class CoreModule {}
 *
 * // 2. 当请求到达时，框架会：
 * //    a. 创建请求上下文 ID
 * //    b. 将实际的 request 对象注册到该上下文
 * //    c. 解析请求作用域的依赖时，返回真实的 request 对象
 *
 * // 3. 在请求作用域服务中使用
 * @Injectable({ scope: Scope.REQUEST })
 * class UserContextService {
 *   constructor(@Inject(REQUEST) private request: Request) {
 *     // this.request 是当前 HTTP 请求的实际对象
 *     console.log(this.request.url);
 *   }
 * }
 * ```
 *
 * 注意事项：
 * - 请求作用域的服务只能被其他请求作用域的服务或控制器注入
 * - 单例作用域的服务不能注入请求作用域的依赖
 * - 使用请求作用域会增加一定的性能开销
 */
export const requestProvider: Provider = {
  provide: REQUEST,
  scope: Scope.REQUEST,
  useFactory: noop,
};
