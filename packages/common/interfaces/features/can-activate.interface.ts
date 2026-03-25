import { Observable } from 'rxjs';
import { ExecutionContext } from './execution-context.interface';

/**
 * 守卫（Guard）接口定义
 *
 * 该接口定义了守卫必须实现的 `canActivate()` 方法。
 * 守卫是 NestJS 中用于控制请求访问权限的核心机制，常用于实现：
 * - 身份认证（Authentication）：验证用户身份是否有效
 * - 权限授权（Authorization）：验证用户是否有权访问特定资源
 * - 角色控制（Role-based Access Control）：基于用户角色限制访问
 * - 速率限制（Rate Limiting）：控制请求频率
 *
 * 守卫的执行时机：
 * - 在所有中间件（Middleware）执行之后
 * - 在任何拦截器（Interceptor）或管道（Pipe）执行之前
 *
 * 返回值说明：
 * - 返回 `true`：请求将继续执行后续的处理流程
 * - 返回 `false`：NestJS 将拒绝该请求，并返回 403 Forbidden 响应
 *
 * 支持的返回类型：
 * - 同步返回：直接返回 `boolean` 值
 * - 异步返回：返回 `Promise<boolean>` 或 RxJS 的 `Observable<boolean>`
 *
 * @example
 * ```typescript
 * @Injectable()
 * export class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest();
 *     return this.validateRequest(request);
 *   }
 * }
 * ```
 *
 * @see [Guards 官方文档](https://docs.nestjs.com/guards)
 *
 * @publicApi
 */
export interface CanActivate {
  /**
   * 判断当前请求是否被允许继续执行
   *
   * 该方法是守卫的核心逻辑所在，NestJS 框架会在请求到达路由处理器之前调用此方法。
   * 开发者需要在此方法中实现具体的访问控制逻辑。
   *
   * @param context - 当前执行上下文对象
   *   ExecutionContext 继承自 ArgumentsHost，提供了以下能力：
   *   - `switchToHttp()`: 获取 HTTP 请求/响应对象（用于 REST API）
   *   - `switchToWs()`: 获取 WebSocket 数据（用于 WebSocket 网关）
   *   - `switchToRpc()`: 获取 RPC 数据（用于微服务）
   *   - `getClass()`: 获取当前路由处理器所属的控制器类
   *   - `getHandler()`: 获取将要执行的路由处理器方法
   *   - `getType()`: 获取当前应用类型（'http' | 'ws' | 'rpc'）
   *
   * @returns 返回值表示是否允许当前请求继续执行
   *   - `boolean`: 同步返回布尔值
   *   - `Promise<boolean>`: 异步返回布尔值（支持 async/await）
   *   - `Observable<boolean>`: RxJS 可观察对象返回布尔值（支持响应式编程）
   */
  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean>;
}
