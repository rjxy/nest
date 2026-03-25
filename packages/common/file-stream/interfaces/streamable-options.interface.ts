/**
 * StreamableFile 配置选项接口
 *
 * 该接口定义了创建 `StreamableFile` 实例时可用的配置选项，
 * 用于控制文件流响应的 HTTP 头信息。
 *
 * @see {@link https://docs.nestjs.com/techniques/streaming-files | NestJS 文件流文档}
 *
 * @remarks
 * 这些选项会被转换为 HTTP 响应头：
 * - `type` -> `Content-Type`
 * - `disposition` -> `Content-Disposition`
 * - `length` -> `Content-Length`
 *
 * @example
 * 完整配置示例：
 * ```typescript
 * import { StreamableFile, StreamableFileOptions } from '@nestjs/common';
 * import { createReadStream } from 'fs';
 *
 * const options: StreamableFileOptions = {
 *   type: 'application/pdf',
 *   disposition: 'attachment; filename="report.pdf"',
 *   length: 1024000,  // 文件大小（字节）
 * };
 *
 * const file = createReadStream('./report.pdf');
 * const streamableFile = new StreamableFile(file, options);
 * ```
 *
 * @example
 * 内联显示文件（在浏览器中直接打开）：
 * ```typescript
 * const options: StreamableFileOptions = {
 *   type: 'image/png',
 *   disposition: 'inline; filename="preview.png"',
 * };
 * ```
 *
 * @example
 * 强制下载文件：
 * ```typescript
 * const options: StreamableFileOptions = {
 *   type: 'application/octet-stream',
 *   disposition: 'attachment; filename="download.zip"',
 * };
 * ```
 *
 * @publicApi
 */
export interface StreamableFileOptions {
  /**
   * 内容类型（MIME 类型）
   *
   * 设置 `Content-Type` 响应头的值，用于告知浏览器文件的类型。
   *
   * @default "application/octet-stream"
   *
   * @remarks
   * 常用 MIME 类型：
   * - `application/pdf` - PDF 文档
   * - `image/png` - PNG 图片
   * - `image/jpeg` - JPEG 图片
   * - `text/plain` - 纯文本
   * - `application/json` - JSON 数据
   * - `application/octet-stream` - 二进制流（通用，触发下载）
   * - `video/mp4` - MP4 视频
   * - `audio/mpeg` - MP3 音频
   *
   * @example
   * ```typescript
   * { type: 'application/pdf' }
   * { type: 'image/png' }
   * ```
   */
  type?: string;

  /**
   * 内容处置方式
   *
   * 设置 `Content-Disposition` 响应头的值，用于指定文件的展示方式和文件名。
   *
   * @remarks
   * 有两种主要的处置方式：
   * - `inline` - 在浏览器中直接显示（如果浏览器支持该文件类型）
   * - `attachment` - 作为附件下载
   *
   * 文件名语法：
   * - 简单文件名：`attachment; filename="file.pdf"`
   * - 支持 UTF-8 编码的文件名：`attachment; filename*=UTF-8''%E6%96%87%E4%BB%B6.pdf`
   *
   * @example
   * ```typescript
   * // 作为附件下载
   * { disposition: 'attachment; filename="report.pdf"' }
   *
   * // 在浏览器中内联显示
   * { disposition: 'inline; filename="preview.png"' }
   *
   * // 支持中文文件名
   * { disposition: `attachment; filename*=UTF-8''${encodeURIComponent('报告.pdf')}` }
   * ```
   */
  disposition?: string | string[];

  /**
   * 内容长度（字节数）
   *
   * 设置 `Content-Length` 响应头的值，用于告知客户端文件的大小。
   *
   * @remarks
   * 设置此值的好处：
   * - 浏览器可以显示下载进度
   * - 客户端可以预先分配内存
   * - 某些客户端可能需要此值来正确处理响应
   *
   * 当使用 `Uint8Array` 或 `Buffer` 创建 `StreamableFile` 时，
   * 如果未指定 `length`，将自动使用 buffer 的长度。
   *
   * @example
   * ```typescript
   * import { statSync } from 'fs';
   *
   * const filePath = './large-file.zip';
   * const fileSize = statSync(filePath).size;
   *
   * const options: StreamableFileOptions = {
   *   type: 'application/zip',
   *   disposition: 'attachment; filename="archive.zip"',
   *   length: fileSize,
   * };
   * ```
   */
  length?: number;
}
