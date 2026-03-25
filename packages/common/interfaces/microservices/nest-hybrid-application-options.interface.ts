/**
 * NestJS 混合应用程序选项接口
 *
 * 定义创建混合应用程序（同时支持 HTTP 和微服务）时的配置选项。
 * 混合应用允许在同一个 NestJS 应用中同时运行 HTTP 服务器和微服务。
 *
 * @remarks
 * 混合应用的典型场景：
 * - 一个应用同时提供 REST API 和微服务端点
 * - 需要在 HTTP 服务中接收微服务消息
 * - 渐进式迁移从单体架构到微服务架构
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { Transport } from '@nestjs/microservices';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 连接微服务，继承主应用配置
 *   app.connectMicroservice(
 *     {
 *       transport: Transport.TCP,
 *       options: { port: 3001 },
 *     },
 *     {
 *       inheritAppConfig: true,  // 继承主应用的管道、守卫等配置
 *     },
 *   );
 *
 *   // 启动所有微服务
 *   await app.startAllMicroservices();
 *
 *   // 启动 HTTP 服务器
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 延迟初始化微服务
 * const microservice = app.connectMicroservice(
 *   { transport: Transport.REDIS },
 *   { deferInitialization: true },  // 延迟初始化
 * );
 *
 * // 手动初始化
 * await microservice.init();
 * await microservice.listen();
 * ```
 *
 * @publicApi
 */
export interface NestHybridApplicationOptions {
  /**
   * 是否继承主应用程序配置
   *
   * 如果设置为 `true`，微服务将继承主应用程序的全局管道、守卫、拦截器和过滤器配置。
   * 这对于确保所有端点（HTTP 和微服务）使用相同的验证和安全规则很有用。
   *
   * @default false
   *
   * @example
   * ```typescript
   * // 主应用配置了 ValidationPipe
   * app.useGlobalPipes(new ValidationPipe());
   *
   * // 微服务也会使用 ValidationPipe
   * app.connectMicroservice(
   *   { transport: Transport.TCP },
   *   { inheritAppConfig: true },
   * );
   * ```
   */
  inheritAppConfig?: boolean;

  /**
   * 是否延迟初始化
   *
   * 如果设置为 `true`，微服务不会立即初始化。
   * 你需要手动调用 `init()` 方法来初始化微服务。
   * 这对于需要在初始化前进行额外配置的场景很有用。
   *
   * @default false
   *
   * @example
   * ```typescript
   * const microservice = app.connectMicroservice(
   *   { transport: Transport.KAFKA },
   *   { deferInitialization: true },
   * );
   *
   * // 执行一些额外配置
   * microservice.useGlobalPipes(new CustomPipe());
   *
   * // 手动初始化
   * await microservice.init();
   * await microservice.listen();
   * ```
   */
  deferInitialization?: boolean;
}
