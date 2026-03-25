/**
 * 旧版路由语法转换器
 *
 * 本文件提供将旧版 path-to-regexp 路由语法转换为新版语法的工具类。
 * Express 5.x 和 fastify/middie 9.x 使用的 path-to-regexp 不再支持匿名通配符，
 * 此转换器帮助开发者平滑迁移。
 *
 * @module router/legacy-route-converter
 */

import { Logger } from '@nestjs/common';

const UNSUPPORTED_PATH_MESSAGE = (_text: TemplateStringsArray, route: string) =>
  `不支持的路由路径: "${route}"。在之前的版本中，符号 ?、* 和 + 用于表示可选或重复的路径参数。最新版本的 "path-to-regexp" 现在要求使用命名参数。例如，不要使用 /users/* 这样的路由来捕获所有以 "/users" 开头的路由，应该使用 /users/*path。更多详情请参阅迁移指南。`;

/**
 * 旧版路由转换器类
 *
 * 提供将旧版路由语法自动转换为新版语法的静态方法。
 * 当检测到旧版语法时会打印警告并尝试自动转换。
 *
 * @class LegacyRouteConverter
 */
export class LegacyRouteConverter {
  private static readonly logger = new Logger(LegacyRouteConverter.name);

  /**
   * 尝试将旧版路由语法转换为新版
   *
   * 检测路由中的旧版通配符语法，尝试自动转换为新版命名参数语法。
   * 如果转换成功会打印警告日志，转换失败则打印错误日志。
   *
   * @param route - 要转换的路由路径
   * @param options - 转换选项
   * @param options.logs - 是否打印日志（默认 true）
   * @returns 转换后的路由路径，无法转换时返回原路由
   */
  static tryConvert(
    route: string,
    options?: {
      logs?: boolean;
    },
  ): string {
    const routeWithLeadingSlash = route.startsWith('/') ? route : `/${route}`;
    const normalizedRoute = route.endsWith('/')
      ? routeWithLeadingSlash
      : `${routeWithLeadingSlash}/`;

    const loggingEnabled = options?.logs ?? true;
    const printWarning = loggingEnabled
      ? this.printWarning.bind(this)
      : () => {};

    /**
     * 处理 (.*) 正则通配符
     */
    if (normalizedRoute.endsWith('/(.*)/')) {
      if (normalizedRoute !== '/(.*)/') {
        printWarning(route);
      }
      return route.replace('(.*)', '{*path}');
    }

    /**
     * 处理末尾 * 通配符
     */
    if (normalizedRoute.endsWith('/*/')) {
      if (normalizedRoute !== '/*/') {
        printWarning(route);
      }
      return route.replace('*', '{*path}');
    }

    /**
     * 处理末尾 + 通配符（一个或多个）
     */
    if (normalizedRoute.endsWith('/+/')) {
      printWarning(route);
      return route.replace('/+', '/*path');
    }

    /**
     * 处理路径中间的 * 通配符
     */
    if (normalizedRoute.includes('/*/')) {
      printWarning(route);
      return route.replaceAll('/*/', (_match, offset) => {
        return `/*path${offset}/`;
      });
    }

    return route;
  }

  /**
   * 打印不支持路径的错误日志
   *
   * @param route - 不支持的路由路径
   */
  static printError(route: string): void {
    this.logger.error(UNSUPPORTED_PATH_MESSAGE`${route}`);
  }

  /**
   * 打印自动转换警告日志
   *
   * @param route - 正在转换的路由路径
   */
  static printWarning(route: string): void {
    this.logger.warn(
      UNSUPPORTED_PATH_MESSAGE`${route}` + ' 正在尝试自动转换...',
    );
  }
}
