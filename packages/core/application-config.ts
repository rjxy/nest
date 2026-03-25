/**
 * NestJS 应用配置类
 *
 * ApplicationConfig 是 NestJS 应用的全局配置管理器，负责管理：
 * - 全局路由前缀（Global Prefix）
 * - 全局增强器（Guards、Pipes、Interceptors、Filters）
 * - WebSocket 适配器
 * - API 版本控制配置
 *
 * 这个类是 NestJS 框架内部使用的核心配置容器，通常不需要直接实例化，
 * 而是通过 NestApplication 实例的方法间接操作。
 *
 * @example
 * ```typescript
 * // 通过 NestApplication 使用配置功能
 * const app = await NestFactory.create(AppModule);
 *
 * // 设置全局前缀 - 所有路由都会加上 /api 前缀
 * app.setGlobalPrefix('api');
 *
 * // 使用全局管道 - 对所有请求进行数据验证
 * app.useGlobalPipes(new ValidationPipe());
 *
 * // 使用全局守卫 - 对所有请求进行身份验证
 * app.useGlobalGuards(new AuthGuard());
 *
 * // 使用全局拦截器 - 对所有请求进行日志记录
 * app.useGlobalInterceptors(new LoggingInterceptor());
 *
 * // 使用全局异常过滤器 - 统一处理所有异常
 * app.useGlobalFilters(new HttpExceptionFilter());
 *
 * await app.listen(3000);
 * ```
 *
 * @example
 * ```typescript
 * // 启用 API 版本控制
 * const app = await NestFactory.create(AppModule);
 *
 * // URI 版本控制：/v1/users, /v2/users
 * app.enableVersioning({
 *   type: VersioningType.URI,
 *   defaultVersion: '1',
 * });
 *
 * // 或者使用 Header 版本控制
 * app.enableVersioning({
 *   type: VersioningType.HEADER,
 *   header: 'X-API-Version',
 * });
 * ```
 *
 * @publicApi
 * @module ApplicationConfig
 */
import {
  CanActivate,
  ExceptionFilter,
  NestInterceptor,
  PipeTransform,
  VersioningOptions,
  WebSocketAdapter,
} from '@nestjs/common';
import { GlobalPrefixOptions } from '@nestjs/common/interfaces';
import { InstanceWrapper } from './injector/instance-wrapper';
import { ExcludeRouteMetadata } from './router/interfaces/exclude-route-metadata.interface';

/**
 * 应用配置类
 *
 * 存储和管理 NestJS 应用的全局配置，包括：
 *
 * **全局前缀配置**
 * - globalPrefix: 全局路由前缀字符串
 * - globalPrefixOptions: 前缀选项，可以排除特定路由
 *
 * **全局增强器**
 * - globalPipes: 全局管道数组，用于数据转换和验证
 * - globalFilters: 全局异常过滤器数组
 * - globalInterceptors: 全局拦截器数组
 * - globalGuards: 全局守卫数组
 *
 * **请求级别增强器（用于 REQUEST/TRANSIENT 作用域）**
 * - globalRequestPipes: 请求作用域的全局管道
 * - globalRequestFilters: 请求作用域的全局过滤器
 * - globalRequestInterceptors: 请求作用域的全局拦截器
 * - globalRequestGuards: 请求作用域的全局守卫
 *
 * @publicApi
 */
export class ApplicationConfig {
  /** 全局路由前缀，如 'api' 会使所有路由变成 /api/xxx */
  private globalPrefix = '';

  /** 全局前缀选项，可以配置排除特定路由不使用前缀 */
  private globalPrefixOptions: GlobalPrefixOptions<ExcludeRouteMetadata> = {};

  /** 全局管道数组 - 用于数据验证和转换 */
  private globalPipes: Array<PipeTransform> = [];

  /** 全局异常过滤器数组 - 用于统一异常处理 */
  private globalFilters: Array<ExceptionFilter> = [];

  /** 全局拦截器数组 - 用于请求/响应拦截 */
  private globalInterceptors: Array<NestInterceptor> = [];

  /** 全局守卫数组 - 用于身份验证和授权 */
  private globalGuards: Array<CanActivate> = [];

  /** API 版本控制选项 */
  private versioningOptions: VersioningOptions;

  /** 请求作用域的全局管道（用于 REQUEST/TRANSIENT 作用域的提供者） */
  private readonly globalRequestPipes: InstanceWrapper<PipeTransform>[] = [];

  /** 请求作用域的全局异常过滤器 */
  private readonly globalRequestFilters: InstanceWrapper<ExceptionFilter>[] =
    [];

  /** 请求作用域的全局拦截器 */
  private readonly globalRequestInterceptors: InstanceWrapper<NestInterceptor>[] =
    [];

  /** 请求作用域的全局守卫 */
  private readonly globalRequestGuards: InstanceWrapper<CanActivate>[] = [];

  /**
   * 创建应用配置实例
   *
   * @param ioAdapter - 可选的 WebSocket 适配器，用于处理 WebSocket 连接
   *
   * @example
   * ```typescript
   * // 内部使用，通常不需要直接实例化
   * const config = new ApplicationConfig();
   *
   * // 或者带有 WebSocket 适配器
   * const config = new ApplicationConfig(new WsAdapter());
   * ```
   */
  constructor(private ioAdapter: WebSocketAdapter | null = null) {}

  /**
   * 设置全局路由前缀
   *
   * @param prefix - 前缀字符串，如 'api' 或 'v1'
   *
   * @example
   * ```typescript
   * config.setGlobalPrefix('api');
   * // 所有路由从 /users 变成 /api/users
   * ```
   */
  public setGlobalPrefix(prefix: string) {
    this.globalPrefix = prefix;
  }

  /**
   * 获取当前的全局路由前缀
   *
   * @returns 当前配置的全局前缀字符串
   */
  public getGlobalPrefix() {
    return this.globalPrefix;
  }

  /**
   * 设置全局前缀选项
   *
   * @param options - 前缀选项，包含要排除的路由列表
   *
   * @example
   * ```typescript
   * config.setGlobalPrefixOptions({
   *   exclude: [
   *     { path: 'health', method: RequestMethod.GET },
   *     { path: 'metrics', method: RequestMethod.ALL },
   *   ],
   * });
   * ```
   */
  public setGlobalPrefixOptions(
    options: GlobalPrefixOptions<ExcludeRouteMetadata>,
  ) {
    this.globalPrefixOptions = options;
  }

  /**
   * 获取全局前缀选项
   *
   * @returns 当前的全局前缀选项配置
   */
  public getGlobalPrefixOptions(): GlobalPrefixOptions<ExcludeRouteMetadata> {
    return this.globalPrefixOptions;
  }

  /**
   * 设置 WebSocket 适配器
   *
   * @param ioAdapter - WebSocket 适配器实例
   *
   * @example
   * ```typescript
   * import { WsAdapter } from '@nestjs/platform-ws';
   *
   * config.setIoAdapter(new WsAdapter(app));
   * ```
   */
  public setIoAdapter(ioAdapter: WebSocketAdapter) {
    this.ioAdapter = ioAdapter;
  }

  /**
   * 获取当前的 WebSocket 适配器
   *
   * @returns WebSocket 适配器实例
   */
  public getIoAdapter(): WebSocketAdapter {
    return this.ioAdapter!;
  }

  /**
   * 添加单个全局管道
   *
   * @param pipe - 管道实例
   *
   * @example
   * ```typescript
   * config.addGlobalPipe(new ValidationPipe());
   * ```
   */
  public addGlobalPipe(pipe: PipeTransform<any>) {
    this.globalPipes.push(pipe);
  }

  /**
   * 批量使用全局管道
   *
   * @param pipes - 管道实例数组
   *
   * @example
   * ```typescript
   * config.useGlobalPipes(
   *   new ValidationPipe(),
   *   new ParseIntPipe(),
   * );
   * ```
   */
  public useGlobalPipes(...pipes: PipeTransform<any>[]) {
    this.globalPipes = this.globalPipes.concat(pipes);
  }

  /**
   * 获取所有全局异常过滤器
   *
   * @returns 全局异常过滤器数组
   */
  public getGlobalFilters(): ExceptionFilter[] {
    return this.globalFilters;
  }

  /**
   * 添加单个全局异常过滤器
   *
   * @param filter - 异常过滤器实例
   */
  public addGlobalFilter(filter: ExceptionFilter) {
    this.globalFilters.push(filter);
  }

  /**
   * 批量使用全局异常过滤器
   *
   * @param filters - 异常过滤器实例数组
   *
   * @example
   * ```typescript
   * config.useGlobalFilters(
   *   new HttpExceptionFilter(),
   *   new AllExceptionsFilter(),
   * );
   * ```
   */
  public useGlobalFilters(...filters: ExceptionFilter[]) {
    this.globalFilters = this.globalFilters.concat(filters);
  }

  /**
   * 获取所有全局管道
   *
   * @returns 全局管道数组
   */
  public getGlobalPipes(): PipeTransform<any>[] {
    return this.globalPipes;
  }

  /**
   * 获取所有全局拦截器
   *
   * @returns 全局拦截器数组
   */
  public getGlobalInterceptors(): NestInterceptor[] {
    return this.globalInterceptors;
  }

  /**
   * 添加单个全局拦截器
   *
   * @param interceptor - 拦截器实例
   */
  public addGlobalInterceptor(interceptor: NestInterceptor) {
    this.globalInterceptors.push(interceptor);
  }

  /**
   * 批量使用全局拦截器
   *
   * @param interceptors - 拦截器实例数组
   *
   * @example
   * ```typescript
   * config.useGlobalInterceptors(
   *   new LoggingInterceptor(),
   *   new TransformInterceptor(),
   * );
   * ```
   */
  public useGlobalInterceptors(...interceptors: NestInterceptor[]) {
    this.globalInterceptors = this.globalInterceptors.concat(interceptors);
  }

  /**
   * 获取所有全局守卫
   *
   * @returns 全局守卫数组
   */
  public getGlobalGuards(): CanActivate[] {
    return this.globalGuards;
  }

  /**
   * 添加单个全局守卫
   *
   * @param guard - 守卫实例
   */
  public addGlobalGuard(guard: CanActivate) {
    this.globalGuards.push(guard);
  }

  /**
   * 批量使用全局守卫
   *
   * @param guards - 守卫实例数组
   *
   * @example
   * ```typescript
   * config.useGlobalGuards(
   *   new AuthGuard(),
   *   new RolesGuard(),
   * );
   * ```
   */
  public useGlobalGuards(...guards: CanActivate[]) {
    this.globalGuards = this.globalGuards.concat(guards);
  }

  /**
   * 添加请求作用域的全局拦截器
   *
   * 用于 REQUEST 或 TRANSIENT 作用域的拦截器，每个请求会创建新实例
   *
   * @param wrapper - 拦截器的实例包装器
   */
  public addGlobalRequestInterceptor(
    wrapper: InstanceWrapper<NestInterceptor>,
  ) {
    this.globalRequestInterceptors.push(wrapper);
  }

  /**
   * 获取所有请求作用域的全局拦截器
   *
   * @returns 拦截器实例包装器数组
   */
  public getGlobalRequestInterceptors(): InstanceWrapper<NestInterceptor>[] {
    return this.globalRequestInterceptors;
  }

  /**
   * 添加请求作用域的全局管道
   *
   * @param wrapper - 管道的实例包装器
   */
  public addGlobalRequestPipe(wrapper: InstanceWrapper<PipeTransform>) {
    this.globalRequestPipes.push(wrapper);
  }

  /**
   * 获取所有请求作用域的全局管道
   *
   * @returns 管道实例包装器数组
   */
  public getGlobalRequestPipes(): InstanceWrapper<PipeTransform>[] {
    return this.globalRequestPipes;
  }

  /**
   * 添加请求作用域的全局异常过滤器
   *
   * @param wrapper - 异常过滤器的实例包装器
   */
  public addGlobalRequestFilter(wrapper: InstanceWrapper<ExceptionFilter>) {
    this.globalRequestFilters.push(wrapper);
  }

  /**
   * 获取所有请求作用域的全局异常过滤器
   *
   * @returns 异常过滤器实例包装器数组
   */
  public getGlobalRequestFilters(): InstanceWrapper<ExceptionFilter>[] {
    return this.globalRequestFilters;
  }

  /**
   * 添加请求作用域的全局守卫
   *
   * @param wrapper - 守卫的实例包装器
   */
  public addGlobalRequestGuard(wrapper: InstanceWrapper<CanActivate>) {
    this.globalRequestGuards.push(wrapper);
  }

  /**
   * 获取所有请求作用域的全局守卫
   *
   * @returns 守卫实例包装器数组
   */
  public getGlobalRequestGuards(): InstanceWrapper<CanActivate>[] {
    return this.globalRequestGuards;
  }

  /**
   * 启用 API 版本控制
   *
   * NestJS 支持多种版本控制策略：
   * - URI 版本控制：/v1/users, /v2/users
   * - Header 版本控制：通过请求头指定版本
   * - Media Type 版本控制：通过 Accept 头指定版本
   * - Custom 版本控制：自定义版本提取逻辑
   *
   * @param options - 版本控制选项
   *
   * @example
   * ```typescript
   * // URI 版本控制（最常用）
   * config.enableVersioning({
   *   type: VersioningType.URI,
   *   defaultVersion: '1',
   *   prefix: 'v',  // 可选，默认为 'v'
   * });
   *
   * // 在控制器中使用
   * @Controller({ version: '1' })
   * export class UsersControllerV1 {}
   *
   * @Controller({ version: '2' })
   * export class UsersControllerV2 {}
   *
   * // 在路由方法中使用
   * @Get()
   * @Version('1')
   * findAllV1() {}
   *
   * @Get()
   * @Version('2')
   * findAllV2() {}
   * ```
   */
  public enableVersioning(options: VersioningOptions): void {
    if (Array.isArray(options.defaultVersion)) {
      // 去除重复的版本号
      options.defaultVersion = Array.from(new Set(options.defaultVersion));
    }

    this.versioningOptions = options;
  }

  /**
   * 获取版本控制配置
   *
   * @returns 版本控制选项，如果未启用则返回 undefined
   */
  public getVersioning(): VersioningOptions | undefined {
    return this.versioningOptions;
  }
}
