/**
 * 可选引入模块
 *
 * 尝试引入指定的包，如果包不存在则返回空对象而不是抛出错误。
 * 这对于可选依赖非常有用，允许代码在依赖不可用时优雅降级。
 *
 * @param packageName - 要引入的包名
 * @param loaderFn - 可选的自定义加载函数
 * @returns 加载的模块，如果加载失败则返回空对象
 *
 * @example
 * ```typescript
 * // 尝试加载可选的缓存包
 * const cacheManager = optionalRequire('cache-manager');
 *
 * if (Object.keys(cacheManager).length > 0) {
 *   // 包存在，使用缓存功能
 *   const cache = cacheManager.caching('memory');
 * } else {
 *   // 包不存在，使用内存存储作为回退
 *   console.log('cache-manager 未安装，使用内存存储');
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 加载可选的 WebSocket 包
 * const ws = optionalRequire('ws');
 *
 * class WebSocketAdapter {
 *   constructor() {
 *     if (!ws.Server) {
 *       throw new Error('请安装 ws 包以使用 WebSocket 功能');
 *     }
 *     this.server = new ws.Server({ noServer: true });
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 使用自定义加载函数
 * const myModule = optionalRequire(
 *   'my-optional-module',
 *   () => require('./fallback-module'),
 * );
 * ```
 *
 * @example
 * ```typescript
 * // 在框架内部用于加载可选平台适配器
 * const fastify = optionalRequire('@nestjs/platform-fastify');
 * const express = optionalRequire('@nestjs/platform-express');
 *
 * function getDefaultAdapter() {
 *   if (fastify.FastifyAdapter) {
 *     return new fastify.FastifyAdapter();
 *   }
 *   if (express.ExpressAdapter) {
 *     return new express.ExpressAdapter();
 *   }
 *   throw new Error('没有可用的 HTTP 适配器');
 * }
 * ```
 */
export function optionalRequire(packageName: string, loaderFn?: Function) {
  try {
    return loaderFn ? loaderFn() : require(packageName);
  } catch (e) {
    return {};
  }
}
