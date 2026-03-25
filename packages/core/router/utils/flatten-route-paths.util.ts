/**
 * 路由路径扁平化工具函数
 *
 * 本文件提供将嵌套的路由树结构扁平化为一维数组的工具函数。
 * 用于 RouterModule 处理嵌套路由配置。
 *
 * @module router/utils/flatten-route-paths
 */

import { Type } from '@nestjs/common';
import { isString, normalizePath } from '@nestjs/common/utils/shared.utils';
import { Routes } from '../interfaces/routes.interface';

/**
 * 将嵌套路由树扁平化为模块-路径对数组
 *
 * 递归遍历路由树结构，将所有模块及其完整路径提取为扁平数组。
 * 子路由的路径会自动与父路由路径拼接。
 *
 * @param routes - 嵌套的路由配置数组
 * @returns 扁平化的模块-路径对数组
 *
 * @example
 * ```typescript
 * // 输入的嵌套路由配置
 * const routes: Routes = [
 *   {
 *     path: 'admin',
 *     module: AdminModule,
 *     children: [
 *       { path: 'users', module: UsersModule },
 *       {
 *         path: 'settings',
 *         module: SettingsModule,
 *         children: [
 *           { path: 'security', module: SecurityModule },
 *         ],
 *       },
 *     ],
 *   },
 *   { path: 'public', module: PublicModule },
 * ];
 *
 * // 调用扁平化函数
 * const result = flattenRoutePaths(routes);
 *
 * // 输出结果
 * // [
 * //   { module: AdminModule, path: 'admin' },
 * //   { module: UsersModule, path: 'admin/users' },
 * //   { module: SettingsModule, path: 'admin/settings' },
 * //   { module: SecurityModule, path: 'admin/settings/security' },
 * //   { module: PublicModule, path: 'public' },
 * // ]
 * ```
 *
 * 支持的路由配置格式：
 * ```typescript
 * // 1. 完整的 RouteTree 对象
 * { path: 'users', module: UsersModule }
 *
 * // 2. 带子路由的配置
 * {
 *   path: 'admin',
 *   module: AdminModule,
 *   children: [...]
 * }
 *
 * // 3. 子路由可以直接是模块类
 * {
 *   path: 'api',
 *   children: [
 *     UsersModule,    // 直接使用模块类
 *     ProductsModule,
 *   ]
 * }
 * ```
 */
export function flattenRoutePaths(routes: Routes) {
  const result: Array<{
    module: Type;
    path: string;
  }> = [];

  routes.forEach(item => {
    /**
     * 如果当前项同时有 module 和 path，直接添加到结果
     */
    if (item.module && item.path) {
      result.push({ module: item.module, path: item.path });
    }

    /**
     * 如果有子路由，递归处理
     */
    if (item.children) {
      const childrenRef = item.children as Routes;

      childrenRef.forEach(child => {
        if (!isString(child) && isString(child.path)) {
          /**
           * 子项是 RouteTree 对象，拼接父路径
           */
          child.path = normalizePath(
            normalizePath(item.path) + normalizePath(child.path),
          );
        } else {
          /**
           * 子项直接是模块类，使用父路径
           */
          result.push({ path: item.path, module: child as any as Type });
        }
      });

      /**
       * 递归处理子路由
       */
      result.push(...flattenRoutePaths(childrenRef));
    }
  });

  return result;
}
