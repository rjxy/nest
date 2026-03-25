/**
 * 文件流模块入口文件
 *
 * 本模块提供了 NestJS 中处理文件流的核心功能，主要用于：
 * - 向客户端发送大文件（如视频、图片、文档等）
 * - 实现文件下载功能
 * - 处理流式响应
 *
 * @module file-stream
 *
 * @example
 * 基本使用示例 - 在控制器中返回文件流：
 * ```typescript
 * import { Controller, Get, StreamableFile } from '@nestjs/common';
 * import { createReadStream } from 'fs';
 * import { join } from 'path';
 *
 * @Controller('files')
 * export class FilesController {
 *   @Get('download')
 *   getFile(): StreamableFile {
 *     const file = createReadStream(join(process.cwd(), 'package.json'));
 *     return new StreamableFile(file, {
 *       type: 'application/json',
 *       disposition: 'attachment; filename="package.json"',
 *     });
 *   }
 * }
 * ```
 *
 * @example
 * 使用 Buffer 创建文件流：
 * ```typescript
 * @Get('buffer')
 * getBuffer(): StreamableFile {
 *   const buffer = Buffer.from('Hello World!');
 *   return new StreamableFile(buffer, {
 *     type: 'text/plain',
 *     length: buffer.length,
 *   });
 * }
 * ```
 */
export * from './streamable-file';
