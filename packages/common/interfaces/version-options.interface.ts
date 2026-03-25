import { VersioningType } from '../enums/version-type.enum';

/**
 * 版本中立符号常量
 *
 * 当路由或控制器使用此符号时，表示它可以响应任何版本的请求，或者不带版本的请求。
 * 这对于需要跨版本兼容的端点非常有用，例如健康检查端点或公共 API。
 *
 * @example
 * ```typescript
 * import { VERSION_NEUTRAL } from '@nestjs/common';
 *
 * // 此控制器可以响应任何版本的请求
 * @Controller({
 *   path: 'health',
 *   version: VERSION_NEUTRAL,
 * })
 * export class HealthController {
 *   @Get()
 *   check() {
 *     return { status: 'ok' };
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export const VERSION_NEUTRAL = Symbol('VERSION_NEUTRAL');

/**
 * 版本值类型
 *
 * 定义了 API 版本的可选值类型，可以是：
 * - 单个版本字符串（如 '1', '2.0'）
 * - VERSION_NEUTRAL 符号（表示版本中立）
 * - 包含多个版本的数组（表示支持多个版本）
 *
 * @example
 * ```typescript
 * // 单个版本
 * @Controller({ path: 'users', version: '1' })
 *
 * // 版本中立
 * @Controller({ path: 'health', version: VERSION_NEUTRAL })
 *
 * // 支持多个版本
 * @Controller({ path: 'products', version: ['1', '2'] })
 *
 * // 支持特定版本和版本中立
 * @Controller({ path: 'config', version: ['1', VERSION_NEUTRAL] })
 * ```
 *
 * @publicApi
 */
export type VersionValue =
  | string
  | typeof VERSION_NEUTRAL
  | Array<string | typeof VERSION_NEUTRAL>;

/**
 * 版本选项接口
 *
 * 用于在控制器或路由方法上指定 API 版本的选项。
 * 当配置了版本后，只有请求版本与指定版本匹配时，才会路由到该控制器或方法。
 *
 * @remarks
 * 版本控制仅支持基于 HTTP 的应用程序，不适用于非 HTTP 的微服务。
 *
 * @example
 * ```typescript
 * // 在控制器上使用
 * @Controller({
 *   path: 'users',
 *   version: '1',  // 只响应 v1 版本的请求
 * })
 * export class UsersV1Controller {
 *   @Get()
 *   findAll() {
 *     return '用户列表 v1';
 *   }
 * }
 *
 * // 在方法上使用 @Version 装饰器
 * @Controller('users')
 * export class UsersController {
 *   @Get()
 *   @Version('1')
 *   findAllV1() {
 *     return '用户列表 v1';
 *   }
 *
 *   @Get()
 *   @Version('2')
 *   findAllV2() {
 *     return '用户列表 v2，包含更多信息';
 *   }
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/techniques/versioning | 版本控制文档}
 * @publicApi
 */
export interface VersionOptions {
  /**
   * 指定可选的 API 版本
   *
   * 配置后，控制器内的方法只会在请求版本与指定值匹配时被路由。
   * 仅支持基于 HTTP 的应用程序（不适用于非 HTTP 微服务）。
   */
  version?: VersionValue;
}

/**
 * 请求头版本控制选项
 *
 * 通过 HTTP 请求头来确定 API 版本。客户端需要在指定的请求头中发送版本号。
 *
 * @example
 * ```typescript
 * // main.ts 中配置
 * import { VersioningType } from '@nestjs/common';
 *
 * const app = await NestFactory.create(AppModule);
 *
 * app.enableVersioning({
 *   type: VersioningType.HEADER,
 *   header: 'X-API-Version',  // 自定义请求头名称
 * });
 *
 * await app.listen(3000);
 *
 * // 客户端请求示例
 * // curl -H "X-API-Version: 1" http://localhost:3000/users
 * // curl -H "X-API-Version: 2" http://localhost:3000/users
 * ```
 *
 * @publicApi
 */
export interface HeaderVersioningOptions {
  /**
   * 版本控制类型：请求头
   */
  type: VersioningType.HEADER;

  /**
   * 包含版本号的请求头名称
   *
   * @example 'X-API-Version', 'Accept-Version', 'API-Version'
   */
  header: string;
}

/**
 * URI 版本控制选项
 *
 * 通过 URL 路径来确定 API 版本。版本号会作为 URL 路径的一部分，
 * 例如 `/api/v1/users` 或 `/api/v2/users`。
 *
 * @example
 * ```typescript
 * // main.ts 中配置
 * import { VersioningType } from '@nestjs/common';
 *
 * const app = await NestFactory.create(AppModule);
 *
 * // 使用默认前缀 'v'
 * app.enableVersioning({
 *   type: VersioningType.URI,
 * });
 * // 路由: GET /v1/users, GET /v2/users
 *
 * // 使用自定义前缀
 * app.enableVersioning({
 *   type: VersioningType.URI,
 *   prefix: 'api/v',
 * });
 * // 路由: GET /api/v1/users, GET /api/v2/users
 *
 * // 不使用前缀
 * app.enableVersioning({
 *   type: VersioningType.URI,
 *   prefix: false,
 * });
 * // 路由: GET /1/users, GET /2/users
 *
 * await app.listen(3000);
 * ```
 *
 * @publicApi
 */
export interface UriVersioningOptions {
  /**
   * 版本控制类型：URI 路径
   */
  type: VersioningType.URI;

  /**
   * 版本号前缀
   *
   * 该前缀会添加在 URI 中版本号的前面。
   * 默认值为 `v`。
   * 设置为 `false` 可禁用前缀。
   *
   * @default 'v'
   *
   * @example
   * 假设版本号为 `1`：
   * - prefix: 'v' → `/api/v1/route`
   * - prefix: 'version' → `/api/version1/route`
   * - prefix: false → `/api/1/route`
   */
  prefix?: string | false;
}

/**
 * 媒体类型版本控制选项
 *
 * 通过 HTTP Accept 请求头中的媒体类型来确定 API 版本。
 * 这符合内容协商的标准实践。
 *
 * @example
 * ```typescript
 * // main.ts 中配置
 * import { VersioningType } from '@nestjs/common';
 *
 * const app = await NestFactory.create(AppModule);
 *
 * app.enableVersioning({
 *   type: VersioningType.MEDIA_TYPE,
 *   key: 'v=',  // 版本参数的键
 * });
 *
 * await app.listen(3000);
 *
 * // 客户端请求示例
 * // curl -H "Accept: application/json;v=1" http://localhost:3000/users
 * // curl -H "Accept: application/json;v=2" http://localhost:3000/users
 * ```
 *
 * @publicApi
 */
export interface MediaTypeVersioningOptions {
  /**
   * 版本控制类型：媒体类型
   */
  type: VersioningType.MEDIA_TYPE;

  /**
   * 媒体类型请求头中用于确定版本的键
   *
   * @example
   * 对于 `application/json;v=1`，键应该是 `v=`
   * 对于 `application/vnd.api+json;version=2`，键应该是 `version=`
   */
  key: string;
}

/**
 * 自定义版本控制选项
 *
 * 允许你实现完全自定义的版本提取逻辑。通过提供一个提取器函数，
 * 你可以从请求的任何部分（如请求头、查询参数、Cookie 等）提取版本信息。
 *
 * @example
 * ```typescript
 * // main.ts 中配置
 * import { VersioningType } from '@nestjs/common';
 * import { Request } from 'express';
 *
 * const app = await NestFactory.create(AppModule);
 *
 * app.enableVersioning({
 *   type: VersioningType.CUSTOM,
 *   extractor: (request: Request) => {
 *     // 从查询参数中提取版本
 *     const version = request.query.version as string;
 *     if (version) return version;
 *
 *     // 从 Cookie 中提取版本
 *     const cookieVersion = request.cookies?.['api-version'];
 *     if (cookieVersion) return cookieVersion;
 *
 *     // 默认返回版本 1
 *     return '1';
 *   },
 * });
 *
 * await app.listen(3000);
 *
 * // 客户端请求示例
 * // curl http://localhost:3000/users?version=2
 * // curl --cookie "api-version=2" http://localhost:3000/users
 * ```
 *
 * @example
 * ```typescript
 * // 返回多个版本（按优先级从高到低排序）
 * app.enableVersioning({
 *   type: VersioningType.CUSTOM,
 *   extractor: (request: Request) => {
 *     const acceptHeader = request.headers['accept'] as string;
 *     // 解析 Accept 头中的所有版本，返回排序后的数组
 *     return ['3.1', '3.0', '2.5', '2', '1.9'];
 *   },
 * });
 * ```
 *
 * @publicApi
 */
export interface CustomVersioningOptions {
  /**
   * 版本控制类型：自定义
   */
  type: VersioningType.CUSTOM;

  /**
   * 版本提取器函数
   *
   * 接收特定于底层平台（如 Express 或 Fastify）的请求对象，
   * 返回单个版本值或按优先级从高到低排序的版本数组。
   *
   * @param request - 请求对象（类型取决于使用的 HTTP 平台）
   * @returns 单个版本字符串或版本字符串数组
   *
   * @example
   * 返回的版本数组示例：['3.1', '3.0', '2.5', '2', '1.9']
   *
   * 提示：使用类型断言或类型收窄来识别具体的请求类型
   */
  extractor: (request: unknown) => string | string[];
}

/**
 * 版本控制通用选项
 *
 * 所有版本控制策略共享的通用配置选项。
 *
 * @publicApi
 */
interface VersioningCommonOptions {
  /**
   * 默认版本
   *
   * 当控制器或方法没有通过 `@Controller()` 或 `@Version()` 指定版本时，
   * 将使用此默认版本作为后备。
   *
   * @example
   * ```typescript
   * app.enableVersioning({
   *   type: VersioningType.URI,
   *   defaultVersion: '1',  // 未指定版本的路由默认为 v1
   * });
   *
   * // 或设置多个默认版本
   * app.enableVersioning({
   *   type: VersioningType.URI,
   *   defaultVersion: ['1', '2'],  // 未指定版本的路由响应 v1 和 v2
   * });
   * ```
   */
  defaultVersion?: VersionOptions['version'];
}

/**
 * 版本控制配置选项类型
 *
 * 这是一个联合类型，组合了通用选项和四种版本控制策略之一。
 * 在应用程序启动时通过 `app.enableVersioning()` 方法使用。
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { VersioningType } from '@nestjs/common';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // URI 版本控制（最常用）
 *   app.enableVersioning({
 *     type: VersioningType.URI,
 *     defaultVersion: '1',
 *   });
 *
 *   // 或者使用请求头版本控制
 *   // app.enableVersioning({
 *   //   type: VersioningType.HEADER,
 *   //   header: 'X-API-Version',
 *   // });
 *
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @see HeaderVersioningOptions - 请求头版本控制
 * @see UriVersioningOptions - URI 版本控制
 * @see MediaTypeVersioningOptions - 媒体类型版本控制
 * @see CustomVersioningOptions - 自定义版本控制
 * @publicApi
 */
export type VersioningOptions = VersioningCommonOptions &
  (
    | HeaderVersioningOptions
    | UriVersioningOptions
    | MediaTypeVersioningOptions
    | CustomVersioningOptions
  );
