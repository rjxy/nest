/**
 * 静态来源类型
 *
 * 定义 CORS 配置中允许的静态来源类型。
 * 可以是布尔值、单个字符串、正则表达式，或它们的数组组合。
 */
type StaticOrigin = boolean | string | RegExp | (string | RegExp)[];

/**
 * 自定义来源函数类型
 *
 * 用于实现自定义的 CORS 来源验证逻辑。该函数接收请求来源作为第一个参数，
 * 以及一个回调函数作为第二个参数，回调函数的签名为 (err, allow)。
 *
 * @param requestOrigin - 请求的来源（Origin 头），可能为 undefined
 * @param callback - 回调函数，用于返回验证结果
 *
 * @example
 * ```typescript
 * const customOrigin: CustomOrigin = (origin, callback) => {
 *   // 从数据库或配置中获取允许的来源
 *   const allowedOrigins = ['https://example.com', 'https://app.example.com'];
 *
 *   if (!origin || allowedOrigins.includes(origin)) {
 *     callback(null, true);
 *   } else {
 *     callback(new Error('不允许的来源'));
 *   }
 * };
 * ```
 *
 * @see {@link https://github.com/expressjs/cors | express cors 官方文档}
 * @publicApi
 */
export type CustomOrigin = (
  requestOrigin: string | undefined,
  callback: (err: Error | null, origin?: StaticOrigin) => void,
) => void;

/**
 * CORS 配置选项接口
 *
 * 定义跨域资源共享（CORS）的配置选项。CORS 是一种安全机制，
 * 允许浏览器向不同域的服务器发送 Ajax 请求。
 *
 * @remarks
 * CORS 相关的 HTTP 响应头：
 * - `Access-Control-Allow-Origin`: 允许的来源
 * - `Access-Control-Allow-Methods`: 允许的 HTTP 方法
 * - `Access-Control-Allow-Headers`: 允许的请求头
 * - `Access-Control-Expose-Headers`: 暴露给客户端的响应头
 * - `Access-Control-Allow-Credentials`: 是否允许发送凭证
 * - `Access-Control-Max-Age`: 预检请求的缓存时间
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 简单配置：允许所有来源
 *   app.enableCors();
 *
 *   // 详细配置
 *   app.enableCors({
 *     origin: ['https://example.com', 'https://app.example.com'],
 *     methods: ['GET', 'POST', 'PUT', 'DELETE'],
 *     allowedHeaders: ['Content-Type', 'Authorization'],
 *     credentials: true,
 *     maxAge: 3600,
 *   });
 *
 *   await app.listen(3000);
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 使用正则表达式匹配来源
 * app.enableCors({
 *   origin: /\.example\.com$/,  // 允许所有 example.com 的子域名
 *   credentials: true,
 * });
 * ```
 *
 * @example
 * ```typescript
 * // 使用动态来源验证
 * app.enableCors({
 *   origin: (origin, callback) => {
 *     // 从数据库加载允许的来源
 *     const allowedOrigins = loadAllowedOriginsFromDb();
 *
 *     if (!origin || allowedOrigins.includes(origin)) {
 *       callback(null, true);
 *     } else {
 *       callback(new Error('CORS 策略不允许此来源'));
 *     }
 *   },
 * });
 * ```
 *
 * @see {@link https://github.com/expressjs/cors | express cors 官方文档}
 * @publicApi
 */
export interface CorsOptions {
  /**
   * 配置 `Access-Control-Allow-Origin` 响应头
   *
   * 指定允许访问资源的来源。可以是：
   * - `true`: 反射请求的来源（允许所有来源）
   * - `false`: 禁用 CORS
   * - 字符串: 指定单个允许的来源
   * - 正则表达式: 匹配允许的来源模式
   * - 数组: 包含多个允许的来源
   * - 函数: 自定义验证逻辑
   *
   * @example
   * ```typescript
   * // 允许单个来源
   * origin: 'https://example.com'
   *
   * // 允许多个来源
   * origin: ['https://example.com', 'https://app.example.com']
   *
   * // 使用正则表达式
   * origin: /\.example\.com$/
   *
   * // 允许所有来源（开发环境）
   * origin: true
   * ```
   */
  origin?: StaticOrigin | CustomOrigin;

  /**
   * 配置 `Access-Control-Allow-Methods` 响应头
   *
   * 指定允许的 HTTP 方法。
   *
   * @example
   * ```typescript
   * methods: 'GET,HEAD,PUT,PATCH,POST,DELETE'
   * // 或
   * methods: ['GET', 'POST', 'PUT', 'DELETE']
   * ```
   */
  methods?: string | string[];

  /**
   * 配置 `Access-Control-Allow-Headers` 响应头
   *
   * 指定允许的请求头。
   *
   * @example
   * ```typescript
   * allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
   * ```
   */
  allowedHeaders?: string | string[];

  /**
   * 配置 `Access-Control-Expose-Headers` 响应头
   *
   * 指定哪些响应头可以暴露给客户端 JavaScript。
   * 默认情况下，只有少数响应头可以被客户端访问。
   *
   * @example
   * ```typescript
   * exposedHeaders: ['X-Custom-Header', 'X-Request-Id']
   * ```
   */
  exposedHeaders?: string | string[];

  /**
   * 配置 `Access-Control-Allow-Credentials` 响应头
   *
   * 如果设置为 true，告诉浏览器允许发送凭证（如 Cookies、HTTP 认证）。
   * 注意：当 credentials 为 true 时，origin 不能设置为 '*'。
   *
   * @default false
   *
   * @example
   * ```typescript
   * // 允许发送凭证
   * app.enableCors({
   *   origin: 'https://example.com',
   *   credentials: true,
   * });
   *
   * // 前端 fetch 调用
   * fetch('https://api.example.com/data', {
   *   credentials: 'include',  // 发送凭证
   * });
   * ```
   */
  credentials?: boolean;

  /**
   * 配置 `Access-Control-Max-Age` 响应头
   *
   * 指定预检请求（OPTIONS）的结果可以被缓存多长时间（秒）。
   * 在缓存期间，浏览器不会再次发送预检请求。
   *
   * @example
   * ```typescript
   * maxAge: 86400  // 缓存 24 小时
   * ```
   */
  maxAge?: number;

  /**
   * 是否将 CORS 预检响应传递给下一个处理程序
   *
   * 如果设置为 true，OPTIONS 请求会继续传递到后续中间件或路由处理程序。
   *
   * @default false
   */
  preflightContinue?: boolean;

  /**
   * 成功的 OPTIONS 请求返回的状态码
   *
   * 某些旧版浏览器（IE11、各种 SmartTV）可能不支持 204 状态码。
   *
   * @default 204
   *
   * @example
   * ```typescript
   * optionsSuccessStatus: 200  // 兼容旧版浏览器
   * ```
   */
  optionsSuccessStatus?: number;
}

/**
 * CORS 选项回调函数接口
 *
 * 用于在动态 CORS 配置中返回配置结果。
 *
 * @param error - 错误对象，如果没有错误则为 null
 * @param options - CORS 配置选项
 */
export interface CorsOptionsCallback {
  (error: Error | null, options: CorsOptions): void;
}

/**
 * CORS 选项委托接口
 *
 * 用于根据请求动态生成 CORS 配置。
 * 这允许你根据不同的请求使用不同的 CORS 策略。
 *
 * @typeParam T - 请求对象类型
 *
 * @example
 * ```typescript
 * import { Request } from 'express';
 *
 * const corsOptionsDelegate: CorsOptionsDelegate<Request> = (req, callback) => {
 *   let corsOptions: CorsOptions;
 *
 *   // 根据请求来源动态配置
 *   if (allowedOrigins.includes(req.header('Origin'))) {
 *     corsOptions = { origin: true, credentials: true };
 *   } else {
 *     corsOptions = { origin: false };
 *   }
 *
 *   callback(null, corsOptions);
 * };
 *
 * app.enableCors(corsOptionsDelegate);
 * ```
 */
export interface CorsOptionsDelegate<T> {
  (req: T, cb: CorsOptionsCallback): void;
}
