/**
 * 路由解析器接口定义
 *
 * 本文件定义了路由解析器的标准接口，用于将控制器实例的路由信息
 * 注册到底层 HTTP 适配器（如 Express 或 Fastify）。
 *
 * @module router/interfaces/resolver
 */

/**
 * 路由解析器接口
 *
 * 定义了路由解析器必须实现的核心方法，包括路由注册和错误处理器设置。
 *
 * @interface Resolver
 *
 * @example
 * ```typescript
 * // RoutesResolver 类实现此接口
 * class RoutesResolver implements Resolver {
 *   resolve(instance: any, basePath: string): void {
 *     // 遍历所有模块
 *     // 扫描控制器的路由定义
 *     // 将路由注册到 HTTP 适配器
 *   }
 *
 *   registerNotFoundHandler(): void {
 *     // 注册 404 处理器
 *     // 当请求的路由不存在时返回 NotFoundException
 *   }
 *
 *   registerExceptionHandler(): void {
 *     // 注册全局异常处理器
 *     // 捕获路由执行过程中的所有未处理异常
 *   }
 * }
 * ```
 *
 * 调用顺序：
 * 1. resolve() - 应用启动时注册所有路由
 * 2. registerNotFoundHandler() - 注册 404 处理器
 * 3. registerExceptionHandler() - 注册全局异常处理器
 */
export interface Resolver {
  /**
   * 解析并注册路由
   *
   * 遍历应用中所有模块的控制器，提取路由定义并注册到 HTTP 适配器。
   *
   * @param instance - HTTP 适配器实例（Express/Fastify）
   * @param basePath - 基础路径（全局前缀）
   */
  resolve(instance: any, basePath: string): void;

  /**
   * 注册 404 未找到处理器
   *
   * 当请求的路由在应用中不存在时，返回标准的 404 响应。
   */
  registerNotFoundHandler(): void;

  /**
   * 注册全局异常处理器
   *
   * 捕获路由执行过程中抛出的所有未处理异常，
   * 并转换为标准的 HTTP 错误响应。
   */
  registerExceptionHandler(): void;
}
