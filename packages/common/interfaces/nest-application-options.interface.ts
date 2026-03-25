import {
  CorsOptions,
  CorsOptionsDelegate,
} from './external/cors-options.interface';
import { HttpsOptions } from './external/https-options.interface';
import { NestApplicationContextOptions } from './nest-application-context-options.interface';

/**
 * NestJS 应用程序选项接口
 *
 * 定义创建 NestJS HTTP 应用程序时的配置选项。继承自 NestApplicationContextOptions，
 * 并添加了 HTTP 特有的配置，如 CORS、HTTPS、请求体解析等。
 *
 * @remarks
 * 这些选项在使用 `NestFactory.create()` 创建 HTTP 应用程序时传递。
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule, {
 *     cors: true,  // 启用 CORS
 *     bodyParser: true,  // 启用请求体解析
 *     logger: ['error', 'warn', 'log'],
 *   });
 *
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 使用 HTTPS
 * import * as fs from 'fs';
 *
 * const httpsOptions = {
 *   key: fs.readFileSync('./secrets/private-key.pem'),
 *   cert: fs.readFileSync('./secrets/certificate.pem'),
 * };
 *
 * const app = await NestFactory.create(AppModule, {
 *   httpsOptions,
 * });
 *
 * await app.listen(443);
 * ```
 *
 * @example
 * ```typescript
 * // 详细的 CORS 配置
 * const app = await NestFactory.create(AppModule, {
 *   cors: {
 *     origin: ['https://example.com', 'https://app.example.com'],
 *     methods: ['GET', 'POST', 'PUT', 'DELETE'],
 *     credentials: true,
 *     maxAge: 3600,
 *   },
 * });
 * ```
 *
 * @publicApi
 */
export interface NestApplicationOptions extends NestApplicationContextOptions {
  /**
   * CORS（跨域资源共享）配置
   *
   * 可以是：
   * - `true`：使用默认 CORS 选项启用 CORS
   * - `CorsOptions`：详细的 CORS 配置对象
   * - `CorsOptionsDelegate`：动态 CORS 配置函数
   *
   * @example
   * ```typescript
   * // 简单启用
   * cors: true
   *
   * // 详细配置
   * cors: {
   *   origin: 'https://example.com',
   *   credentials: true,
   * }
   *
   * // 动态配置
   * cors: (req, callback) => {
   *   const corsOptions = { origin: allowedOrigins.includes(req.header('Origin')) };
   *   callback(null, corsOptions);
   * }
   * ```
   *
   * @see {@link https://github.com/expressjs/cors#configuration-options | CORS 配置选项}
   */
  cors?: boolean | CorsOptions | CorsOptionsDelegate<any>;

  /**
   * 是否使用底层平台的请求体解析器
   *
   * 如果设置为 `false`，你需要自己配置请求体解析中间件。
   * 当你需要访问原始请求体或使用自定义解析逻辑时很有用。
   *
   * @default true
   *
   * @example
   * ```typescript
   * // 禁用内置请求体解析器
   * const app = await NestFactory.create(AppModule, {
   *   bodyParser: false,
   * });
   *
   * // 手动添加自定义解析器
   * app.use(json({ limit: '50mb' }));
   * app.use(urlencoded({ extended: true, limit: '50mb' }));
   * ```
   */
  bodyParser?: boolean;

  /**
   * HTTPS 配置选项
   *
   * 设置后，应用程序将使用 HTTPS 而不是 HTTP。
   * 包含 TLS/SSL 证书和密钥的配置。
   *
   * @example
   * ```typescript
   * import * as fs from 'fs';
   *
   * httpsOptions: {
   *   key: fs.readFileSync('./key.pem'),
   *   cert: fs.readFileSync('./cert.pem'),
   *   // 可选：启用双向 TLS
   *   ca: fs.readFileSync('./ca.pem'),
   *   requestCert: true,
   *   rejectUnauthorized: true,
   * }
   * ```
   */
  httpsOptions?: HttpsOptions;

  /**
   * 是否在请求对象上注册原始请求体
   *
   * 启用后，可以通过 `req.rawBody` 访问原始请求体。
   * 这对于需要验证请求签名的场景很有用，例如 Webhook 验证。
   *
   * @default false
   *
   * @example
   * ```typescript
   * const app = await NestFactory.create(AppModule, {
   *   rawBody: true,
   * });
   *
   * // 在控制器中访问原始请求体
   * @Post('webhook')
   * handleWebhook(@Req() req: RawBodyRequest<Request>) {
   *   const rawBody = req.rawBody;
   *   const signature = req.headers['x-signature'];
   *   // 验证签名...
   * }
   * ```
   */
  rawBody?: boolean;

  /**
   * 是否强制关闭打开的 HTTP 连接
   *
   * 如果由于 HTTP 适配器中的 keep-alive 连接导致重启应用程序时挂起，
   * 启用此选项可以强制关闭这些连接。
   *
   * @default false
   *
   * @example
   * ```typescript
   * // 在需要快速重启的开发环境中使用
   * const app = await NestFactory.create(AppModule, {
   *   forceCloseConnections: true,
   * });
   * ```
   */
  forceCloseConnections?: boolean;
}
