/**
 * @fileoverview Version API 版本装饰器
 *
 * @Version() 装饰器用于为 API 端点设置版本号。
 * NestJS 支持多种版本控制策略，允许同时维护多个 API 版本。
 *
 * 核心概念:
 * - API 版本控制: 允许多个版本的 API 同时运行
 * - 版本策略: URI、Header、Media Type、Custom 四种策略
 * - 向后兼容: 在引入新功能时不破坏现有客户端
 *
 * 版本控制策略:
 * 1. URI 版本控制: /v1/users, /v2/users
 * 2. Header 版本控制: X-API-Version: 1
 * 3. Media Type 版本控制: Accept: application/vnd.company.v1+json
 * 4. 自定义版本控制: 通过函数自定义版本提取逻辑
 *
 * 元数据存储:
 * - VERSION_METADATA: 存储端点的版本信息
 */

import { VERSION_METADATA } from '../../constants';
import { VersionValue } from '../../interfaces/version-options.interface';

/**
 * @Version() 装饰器
 *
 * 设置端点（方法）的 API 版本。
 * 只有当请求的版本匹配时，该端点才会处理请求。
 *
 * 特殊值:
 * - VERSION_NEUTRAL: 表示端点对所有版本都有效
 *
 * @param version 版本值（字符串、字符串数组或 Symbol）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * // 场景1: 启用 API 版本控制
 *
 * // main.ts - 配置版本控制策略
 * import { VersioningType } from '@nestjs/common';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 启用 URI 版本控制
 *   app.enableVersioning({
 *     type: VersioningType.URI,
 *   });
 *
 *   await app.listen(3000);
 * }
 *
 * // 访问路径: GET /v1/users, GET /v2/users
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 方法级别版本控制
 *
 * @Controller('users')
 * export class UsersController {
 *   // GET /v1/users
 *   @Get()
 *   @Version('1')
 *   findAllV1(): string {
 *     return 'This is version 1';
 *   }
 *
 *   // GET /v2/users
 *   @Get()
 *   @Version('2')
 *   findAllV2(): string {
 *     return 'This is version 2 with more features';
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 控制器级别版本控制
 *
 * // 所有方法都是 v1
 * @Controller({
 *   path: 'cats',
 *   version: '1',
 * })
 * export class CatsControllerV1 {
 *   @Get()
 *   findAll() { return 'v1 cats'; }
 * }
 *
 * // 所有方法都是 v2
 * @Controller({
 *   path: 'cats',
 *   version: '2',
 * })
 * export class CatsControllerV2 {
 *   @Get()
 *   findAll() { return 'v2 cats with pagination'; }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 支持多个版本
 *
 * @Controller('items')
 * export class ItemsController {
 *   // 同时支持 v1 和 v2
 *   // GET /v1/items 和 GET /v2/items 都会路由到这里
 *   @Get()
 *   @Version(['1', '2'])
 *   findAll() {
 *     return 'Works for both v1 and v2';
 *   }
 *
 *   // 只支持 v3
 *   @Get('new-feature')
 *   @Version('3')
 *   newFeature() {
 *     return 'Only available in v3';
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 版本中立（所有版本都可访问）
 *
 * import { VERSION_NEUTRAL } from '@nestjs/common';
 *
 * @Controller('health')
 * export class HealthController {
 *   // GET /health（无版本前缀）
 *   // GET /v1/health, GET /v2/health 都可访问
 *   @Get()
 *   @Version(VERSION_NEUTRAL)
 *   check() {
 *     return { status: 'ok' };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景6: Header 版本控制策略
 *
 * // main.ts
 * app.enableVersioning({
 *   type: VersioningType.HEADER,
 *   header: 'X-API-Version',
 * });
 *
 * // 请求示例:
 * // curl -H "X-API-Version: 1" http://localhost:3000/users
 * // curl -H "X-API-Version: 2" http://localhost:3000/users
 * ```
 *
 * @example
 * ```typescript
 * // 场景7: Media Type 版本控制策略
 *
 * // main.ts
 * app.enableVersioning({
 *   type: VersioningType.MEDIA_TYPE,
 *   key: 'v=',  // Accept: application/json;v=1
 * });
 *
 * // 请求示例:
 * // curl -H "Accept: application/json;v=1" http://localhost:3000/users
 * ```
 *
 * @example
 * ```typescript
 * // 场景8: 自定义版本提取
 *
 * // main.ts
 * app.enableVersioning({
 *   type: VersioningType.CUSTOM,
 *   extractor: (request: Request) => {
 *     // 从查询参数提取版本
 *     return request.query.version || '1';
 *   },
 * });
 *
 * // 请求示例:
 * // GET /users?version=2
 * ```
 *
 * @example
 * ```typescript
 * // 场景9: 版本迁移示例
 *
 * @Controller('orders')
 * export class OrdersController {
 *   // v1: 返回简单数据结构
 *   @Get()
 *   @Version('1')
 *   findAllV1() {
 *     return [{ id: 1, total: 100 }];
 *   }
 *
 *   // v2: 返回分页数据结构（不破坏 v1 客户端）
 *   @Get()
 *   @Version('2')
 *   findAllV2() {
 *     return {
 *       data: [{ id: 1, total: 100 }],
 *       pagination: { page: 1, total: 1 },
 *     };
 *   }
 * }
 * ```
 */
export function Version(version: VersionValue): MethodDecorator {
  // 如果版本是数组，去除重复值
  if (Array.isArray(version)) {
    version = Array.from(new Set(version));
  }

  return (
    target: any,
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<any>,
  ) => {
    // 将版本信息存储到方法的元数据中
    // 路由解析器会读取此元数据来决定路由匹配
    Reflect.defineMetadata(VERSION_METADATA, version, descriptor.value);
    return descriptor;
  };
}
