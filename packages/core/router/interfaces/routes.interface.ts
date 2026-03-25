/**
 * 路由树接口定义
 *
 * 本文件定义了 NestJS 路由系统中路由树的结构，用于 RouterModule.register()
 * 方法配置模块级别的路由前缀和嵌套路由结构。
 *
 * @module router/interfaces/routes
 */

import { Type } from '@nestjs/common';

/**
 * 路由树节点接口
 *
 * 定义了路由树中每个节点的结构，支持嵌套子路由配置。
 *
 * @interface RouteTree
 *
 * @property {string} path - 路由路径前缀
 * @property {Type<any>} [module] - 关联的模块类
 * @property {(RouteTree | Type<any>)[]} [children] - 子路由或子模块数组
 *
 * @example
 * ```typescript
 * // 基础路由树配置
 * const routes: RouteTree = {
 *   path: 'api',
 *   module: ApiModule,
 *   children: [
 *     {
 *       path: 'v1',
 *       module: V1Module,
 *     },
 *     {
 *       path: 'v2',
 *       module: V2Module,
 *     },
 *   ],
 * };
 *
 * // 使用 RouterModule 注册
 * @Module({
 *   imports: [
 *     RouterModule.register([
 *       {
 *         path: 'admin',
 *         module: AdminModule,
 *         children: [
 *           { path: 'users', module: UsersModule },
 *           { path: 'roles', module: RolesModule },
 *         ],
 *       },
 *     ]),
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * 上述配置将产生以下路由：
 * - /admin/* -> AdminModule 的控制器
 * - /admin/users/* -> UsersModule 的控制器
 * - /admin/roles/* -> RolesModule 的控制器
 */
export interface RouteTree {
  /**
   * 路由路径前缀
   * 该路径会作为关联模块中所有控制器路由的前缀
   */
  path: string;

  /**
   * 关联的模块类
   * 可选，如果不指定则仅用于分组子路由
   */
  module?: Type<any>;

  /**
   * 子路由配置数组
   * 可以是 RouteTree 对象或直接是模块类
   * 子路由的路径会自动与父路由路径拼接
   */
  children?: (RouteTree | Type<any>)[];
}

/**
 * 路由数组类型
 *
 * Routes 是 RouteTree 数组的类型别名，用于 RouterModule.register() 方法的参数类型。
 *
 * @type Routes
 *
 * @example
 * ```typescript
 * const routes: Routes = [
 *   { path: 'users', module: UsersModule },
 *   { path: 'products', module: ProductsModule },
 *   {
 *     path: 'orders',
 *     module: OrdersModule,
 *     children: [
 *       { path: 'history', module: OrderHistoryModule },
 *     ],
 *   },
 * ];
 * ```
 */
export type Routes = RouteTree[];
