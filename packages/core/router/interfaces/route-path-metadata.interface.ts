/**
 * 路由路径元数据接口定义
 *
 * 本文件定义了构建完整路由路径所需的所有元数据信息。
 * RoutePathFactory 使用这些元数据来组装最终的 URL 路径。
 *
 * @module router/interfaces/route-path-metadata
 */

import { VersioningOptions } from '@nestjs/common';
import { VersionValue } from '@nestjs/common/interfaces';

/**
 * 路由路径元数据接口
 *
 * 包含构建完整路由路径所需的各层级路径信息和版本配置。
 * 最终路径 = globalPrefix + versionPrefix + modulePath + ctrlPath + methodPath
 *
 * @interface RoutePathMetadata
 *
 * @example
 * ```typescript
 * // 假设有以下配置：
 * // app.setGlobalPrefix('api');
 * // app.enableVersioning({ type: VersioningType.URI, prefix: 'v' });
 *
 * @Module({
 *   imports: [RouterModule.register([{ path: 'admin', module: AdminModule }])],
 * })
 * class AppModule {}
 *
 * @Controller({ path: 'users', version: '1' })
 * class UsersController {
 *   @Get('profile')
 *   @Version('2')
 *   getProfile() {}
 * }
 *
 * // 对应的 RoutePathMetadata：
 * const metadata: RoutePathMetadata = {
 *   globalPrefix: 'api',
 *   modulePath: 'admin',
 *   ctrlPath: 'users',
 *   methodPath: 'profile',
 *   controllerVersion: '1',
 *   methodVersion: '2',        // 方法级版本覆盖控制器级版本
 *   versioningOptions: { type: VersioningType.URI, prefix: 'v' },
 * };
 *
 * // 最终生成的路由路径：/api/v2/admin/users/profile
 * ```
 */
export interface RoutePathMetadata {
  /**
   * 控制器级路径
   *
   * 通过 @Controller('path') 装饰器定义的路径。
   *
   * @example
   * ```typescript
   * @Controller('users')  // ctrlPath = 'users'
   * class UsersController {}
   *
   * @Controller({ path: 'products' })  // ctrlPath = 'products'
   * class ProductsController {}
   * ```
   */
  ctrlPath?: string;

  /**
   * 方法级路径
   *
   * 通过 @Get()、@Post() 等 HTTP 方法装饰器定义的路径。
   *
   * @example
   * ```typescript
   * @Get('profile')      // methodPath = 'profile'
   * @Post(':id/update')  // methodPath = ':id/update'
   * ```
   */
  methodPath?: string;

  /**
   * 全局路由前缀
   *
   * 通过 app.setGlobalPrefix() 方法设置的全局前缀。
   *
   * @example
   * ```typescript
   * const app = await NestFactory.create(AppModule);
   * app.setGlobalPrefix('api');  // globalPrefix = 'api'
   * ```
   */
  globalPrefix?: string;

  /**
   * 模块级路径
   *
   * 通过 RouterModule.register() 为模块配置的路径前缀。
   *
   * @example
   * ```typescript
   * RouterModule.register([
   *   { path: 'admin', module: AdminModule },  // modulePath = 'admin'
   * ])
   * ```
   */
  modulePath?: string;

  /**
   * 控制器级版本号
   *
   * 通过 @Controller({ version: '1' }) 定义的版本。
   *
   * @example
   * ```typescript
   * @Controller({ path: 'users', version: '1' })
   * class UsersV1Controller {}
   *
   * @Controller({ path: 'users', version: ['1', '2'] })  // 多版本
   * class UsersController {}
   * ```
   */
  controllerVersion?: VersionValue;

  /**
   * 方法级版本号
   *
   * 通过 @Version() 装饰器定义的版本，会覆盖控制器级版本。
   *
   * @example
   * ```typescript
   * @Version('2')
   * @Get('profile')
   * getProfile() {}
   *
   * @Version(['1', '2'])  // 支持多个版本
   * @Get('list')
   * getList() {}
   * ```
   */
  methodVersion?: VersionValue;

  /**
   * API 版本控制配置
   *
   * 通过 app.enableVersioning() 设置的全局版本控制选项。
   *
   * @example
   * ```typescript
   * // URI 版本控制（在 URL 中）
   * app.enableVersioning({
   *   type: VersioningType.URI,
   *   prefix: 'v',  // /v1/users
   * });
   *
   * // Header 版本控制
   * app.enableVersioning({
   *   type: VersioningType.HEADER,
   *   header: 'X-API-Version',
   * });
   *
   * // Media Type 版本控制
   * app.enableVersioning({
   *   type: VersioningType.MEDIA_TYPE,
   *   key: 'v=',  // Accept: application/json;v=1
   * });
   * ```
   */
  versioningOptions?: VersioningOptions;
}
