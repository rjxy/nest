import { Logger } from '@nestjs/common';

/**
 * 缺少必需依赖的错误消息模板
 *
 * 当尝试加载的平台适配器包未安装时，生成友好的错误提示。
 *
 * @param defaultPlatform - 默认平台包名
 * @param transport - 传输协议/平台名称
 * @returns 格式化的错误消息
 */
const MISSING_REQUIRED_DEPENDENCY = (
  defaultPlatform: string,
  transport: string,
) =>
  `No driver (${transport}) has been selected. In order to take advantage of the default driver, please, ensure to install the "${defaultPlatform}" package ($ npm install ${defaultPlatform}).`;

/**
 * 包加载器专用日志实例
 */
const logger = new Logger('PackageLoader');

/**
 * 加载 HTTP 适配器或其他平台依赖
 *
 * 尝试加载指定的平台包，如果加载失败则输出错误日志并退出进程。
 * 这个函数通常在应用启动时用于加载必需的平台依赖。
 *
 * @param defaultPlatform - 要加载的包名（如 '@nestjs/platform-express'）
 * @param transport - 传输协议/平台名称（用于错误消息）
 * @param loaderFn - 可选的自定义加载函数
 * @returns 加载的模块
 *
 * @example
 * ```typescript
 * // 加载 Express 适配器
 * const express = loadAdapter(
 *   '@nestjs/platform-express',
 *   'Express',
 * );
 *
 * // 使用加载的适配器
 * const app = await NestFactory.create(AppModule, new express.ExpressAdapter());
 * ```
 *
 * @example
 * ```typescript
 * // 加载 Fastify 适配器
 * const fastify = loadAdapter(
 *   '@nestjs/platform-fastify',
 *   'Fastify',
 * );
 * ```
 *
 * @example
 * ```typescript
 * // 使用自定义加载函数
 * const customAdapter = loadAdapter(
 *   'my-custom-adapter',
 *   'Custom',
 *   () => require('./my-adapter'),
 * );
 * ```
 *
 * @example
 * ```typescript
 * // 如果包未安装，会输出如下错误并退出：
 * // [PackageLoader] No driver (Express) has been selected.
 * // In order to take advantage of the default driver, please,
 * // ensure to install the "@nestjs/platform-express" package
 * // ($ npm install @nestjs/platform-express).
 * ```
 */
export function loadAdapter(
  defaultPlatform: string,
  transport: string,
  loaderFn?: Function,
) {
  try {
    // 尝试使用自定义加载函数或直接 require
    return loaderFn ? loaderFn() : require(defaultPlatform);
  } catch (e) {
    // 加载失败，输出错误并退出进程
    logger.error(MISSING_REQUIRED_DEPENDENCY(defaultPlatform, transport));
    process.exit(1);
  }
}
