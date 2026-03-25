/**
 * 内部提供者存储模块
 *
 * 该模块用于存储 NestJS 框架内部使用的提供者，如 HTTP 适配器。
 * 这些提供者不是通过标准的依赖注入流程注册的，而是由框架直接管理。
 *
 * 存储的提供者：
 * - HttpAdapter: HTTP 适配器（Express、Fastify 等）
 * - HttpAdapterHost: HTTP 适配器宿主，提供对适配器的访问
 *
 * @example
 * ```typescript
 * // 在 NestContainer 中使用
 * const storage = new InternalProvidersStorage();
 *
 * // 设置 HTTP 适配器
 * const expressAdapter = new ExpressAdapter();
 * storage.httpAdapter = expressAdapter;
 *
 * // 获取 HTTP 适配器宿主
 * const host = storage.httpAdapterHost;
 * console.log(host.httpAdapter); // ExpressAdapter 实例
 * ```
 *
 * @module
 */

import { AbstractHttpAdapter } from '../adapters';
import { HttpAdapterHost } from '../helpers/http-adapter-host';

/**
 * 内部提供者存储类
 *
 * 存储框架内部使用的核心提供者。
 * 这些提供者由 NestContainer 直接管理。
 *
 * @example
 * ```typescript
 * const storage = new InternalProvidersStorage();
 *
 * // 设置 HTTP 适配器
 * storage.httpAdapter = new ExpressAdapter();
 *
 * // 访问 HTTP 适配器宿主
 * const host = storage.httpAdapterHost;
 *
 * // 在服务中使用
 * @Injectable()
 * class MyService {
 *   constructor(
 *     private readonly httpAdapterHost: HttpAdapterHost
 *   ) {
 *     const adapter = this.httpAdapterHost.httpAdapter;
 *     const expressApp = adapter.getInstance();
 *   }
 * }
 * ```
 */
export class InternalProvidersStorage {
  /** HTTP 适配器宿主实例 */
  private readonly _httpAdapterHost = new HttpAdapterHost();
  /** HTTP 适配器实例 */
  private _httpAdapter: AbstractHttpAdapter;

  /**
   * 获取 HTTP 适配器宿主
   *
   * HttpAdapterHost 是一个包装器，提供对底层 HTTP 适配器的访问。
   * 可以注入到服务中使用。
   *
   * @returns HttpAdapterHost 实例
   */
  get httpAdapterHost(): HttpAdapterHost {
    return this._httpAdapterHost;
  }

  /**
   * 获取 HTTP 适配器
   *
   * @returns AbstractHttpAdapter 实例
   */
  get httpAdapter(): AbstractHttpAdapter {
    return this._httpAdapter;
  }

  /**
   * 设置 HTTP 适配器
   *
   * @param httpAdapter - HTTP 适配器实例
   */
  set httpAdapter(httpAdapter: AbstractHttpAdapter) {
    this._httpAdapter = httpAdapter;
  }
}
