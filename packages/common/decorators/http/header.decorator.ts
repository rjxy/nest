/**
 * @fileoverview Header 响应头装饰器
 *
 * @Header() 装饰器用于设置 HTTP 响应头。
 * 可以设置缓存策略、CORS、内容类型等各种响应头。
 *
 * 常见响应头:
 * - Cache-Control: 缓存策略
 * - Content-Type: 内容类型
 * - X-Custom-Header: 自定义头
 * - Content-Disposition: 文件下载相关
 *
 * 元数据存储:
 * - HEADERS_METADATA: 存储响应头配置
 */

import { HEADERS_METADATA } from '../../constants';
import { extendArrayMetadata } from '../../utils/extend-metadata.util';

/**
 * @Header() 装饰器
 *
 * 设置 HTTP 响应头。
 * 可以多次使用以设置多个响应头。
 *
 * @param name 响应头名称
 * @param value 响应头值（可以是字符串或返回字符串的函数）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('api')
 * export class ApiController {
 *   // 设置缓存策略
 *   @Get('data')
 *   @Header('Cache-Control', 'max-age=3600')
 *   getData() {
 *     return { data: 'cached for 1 hour' };
 *   }
 *
 *   // 设置多个响应头
 *   @Get('download')
 *   @Header('Content-Type', 'application/octet-stream')
 *   @Header('Content-Disposition', 'attachment; filename="file.txt"')
 *   download() {
 *     return this.filesService.getFileContent();
 *   }
 *
 *   // 禁用缓存
 *   @Get('realtime')
 *   @Header('Cache-Control', 'no-cache, no-store, must-revalidate')
 *   @Header('Pragma', 'no-cache')
 *   @Header('Expires', '0')
 *   getRealtimeData() {
 *     return { timestamp: Date.now() };
 *   }
 *
 *   // 设置自定义响应头
 *   @Get('info')
 *   @Header('X-App-Version', '1.0.0')
 *   @Header('X-Request-Id', () => crypto.randomUUID())
 *   getInfo() {
 *     return { message: 'Hello' };
 *   }
 *
 *   // 使用函数动态生成值
 *   @Get('dynamic')
 *   @Header('X-Timestamp', () => new Date().toISOString())
 *   getDynamic() {
 *     return { data: 'dynamic header' };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // CORS 相关响应头（通常使用 enableCors() 配置更方便）
 * @Controller('api')
 * export class ApiController {
 *   @Get('cross-origin')
 *   @Header('Access-Control-Allow-Origin', '*')
 *   @Header('Access-Control-Allow-Methods', 'GET, POST')
 *   crossOrigin() {
 *     return { data: 'accessible from any origin' };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 安全相关响应头
 * @Controller('secure')
 * export class SecureController {
 *   @Get()
 *   @Header('X-Content-Type-Options', 'nosniff')
 *   @Header('X-Frame-Options', 'DENY')
 *   @Header('X-XSS-Protection', '1; mode=block')
 *   @Header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
 *   getSecure() {
 *     return { secure: true };
 *   }
 * }
 * ```
 */
export function Header(
  name: string,
  value: string | (() => string),
): MethodDecorator {
  return (
    target: object,
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<any>,
  ) => {
    // 将响应头配置追加到元数据数组中
    // 支持多次调用 @Header() 设置多个响应头
    extendArrayMetadata(HEADERS_METADATA, [{ name, value }], descriptor.value);
    return descriptor;
  };
}
