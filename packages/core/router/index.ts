/**
 * 路由模块导出入口文件
 *
 * 本文件是 NestJS 路由系统的统一导出入口，将路由相关的接口、请求处理器和核心模块
 * 集中导出，方便外部模块统一引用。
 *
 * @module router
 *
 * 导出内容：
 * - interfaces: 路由相关的接口定义（如 RouteTree, ExcludeRouteMetadata 等）
 * - request: 请求相关的常量和提供者（如 REQUEST token）
 * - RouterModule: 核心路由模块，用于配置模块级别的路由前缀
 *
 * @example
 * ```typescript
 * import { RouterModule, REQUEST, Routes } from '@nestjs/core/router';
 *
 * // 使用 RouterModule 配置路由
 * @Module({
 *   imports: [
 *     RouterModule.register([
 *       {
 *         path: 'admin',
 *         module: AdminModule,
 *       },
 *       {
 *         path: 'users',
 *         module: UsersModule,
 *       },
 *     ]),
 *   ],
 * })
 * export class AppModule {}
 * ```
 */
export * from './interfaces';
export * from './request';
export { RouterModule } from './router-module';
