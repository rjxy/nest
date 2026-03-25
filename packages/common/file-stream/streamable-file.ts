import { Readable } from 'stream';
import { types } from 'util';
import { HttpStatus } from '../enums';
import { Logger } from '../services';
import { isFunction } from '../utils/shared.utils';
import { StreamableFileOptions, StreamableHandlerResponse } from './interfaces';

/**
 * 可流式传输的文件类
 *
 * `StreamableFile` 是 NestJS 提供的用于处理文件流响应的核心类。
 * 它封装了一个可读流（Readable），使得在控制器中返回文件变得简单高效。
 *
 * @remarks
 * 使用 `StreamableFile` 的优势：
 * - **内存效率**：不需要将整个文件加载到内存中
 * - **大文件支持**：可以流式传输任意大小的文件
 * - **自动处理**：NestJS 会自动设置正确的响应头
 * - **错误处理**：内置错误处理机制，可自定义
 *
 * @see {@link https://docs.nestjs.com/techniques/streaming-files | NestJS 文件流文档}
 *
 * @example
 * 基础用法 - 从文件系统读取并流式传输：
 * ```typescript
 * import { Controller, Get, StreamableFile } from '@nestjs/common';
 * import { createReadStream } from 'fs';
 * import { join } from 'path';
 *
 * @Controller('files')
 * export class FilesController {
 *   @Get('download')
 *   downloadFile(): StreamableFile {
 *     const filePath = join(process.cwd(), 'uploads', 'document.pdf');
 *     const fileStream = createReadStream(filePath);
 *
 *     return new StreamableFile(fileStream, {
 *       type: 'application/pdf',
 *       disposition: 'attachment; filename="document.pdf"',
 *     });
 *   }
 * }
 * ```
 *
 * @example
 * 使用 Buffer 创建流：
 * ```typescript
 * @Get('json')
 * getJsonData(): StreamableFile {
 *   const data = JSON.stringify({ message: 'Hello World' });
 *   const buffer = Buffer.from(data);
 *
 *   return new StreamableFile(buffer, {
 *     type: 'application/json',
 *   });
 * }
 * ```
 *
 * @example
 * 自定义错误处理：
 * ```typescript
 * @Get('video')
 * streamVideo(): StreamableFile {
 *   const videoStream = createReadStream('./video.mp4');
 *   const streamable = new StreamableFile(videoStream, {
 *     type: 'video/mp4',
 *   });
 *
 *   // 自定义错误处理
 *   streamable.setErrorHandler((err, res) => {
 *     if (!res.destroyed && !res.headersSent) {
 *       res.statusCode = 500;
 *       res.send('视频加载失败');
 *     }
 *   });
 *
 *   // 自定义错误日志
 *   streamable.setErrorLogger((err) => {
 *     console.error('视频流错误:', err.message);
 *   });
 *
 *   return streamable;
 * }
 * ```
 *
 * @example
 * 配合 Response 装饰器使用（设置额外的响应头）：
 * ```typescript
 * import { Controller, Get, Res, StreamableFile } from '@nestjs/common';
 * import { Response } from 'express';
 *
 * @Controller('files')
 * export class FilesController {
 *   @Get('image')
 *   getImage(@Res({ passthrough: true }) res: Response): StreamableFile {
 *     const imageStream = createReadStream('./image.png');
 *
 *     // 设置缓存头
 *     res.set({
 *       'Cache-Control': 'public, max-age=86400',
 *       'ETag': '"image-v1"',
 *     });
 *
 *     return new StreamableFile(imageStream, {
 *       type: 'image/png',
 *     });
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class StreamableFile {
  /**
   * 底层的可读流实例
   *
   * 存储要传输的文件数据流。无论是通过 Buffer 还是 Readable 创建，
   * 最终都会被转换为 Readable 流进行传输。
   */
  private readonly stream: Readable;

  /**
   * 日志记录器实例
   *
   * 用于记录文件流处理过程中的日志信息，
   * 特别是在发生错误时记录错误详情。
   */
  protected logger = new Logger('StreamableFile');

  /**
   * 错误处理回调函数
   *
   * 当文件流传输过程中发生错误时调用此函数。
   * 默认行为：
   * 1. 如果连接已销毁，直接返回（不做任何处理）
   * 2. 如果响应头已发送，结束响应
   * 3. 否则，设置状态码为 400 并发送错误消息
   *
   * @param err - 发生的错误对象
   * @param response - HTTP 响应对象的抽象
   */
  protected handleError: (
    err: Error,
    response: StreamableHandlerResponse,
  ) => void = (err: Error, res) => {
    // 如果连接已被客户端断开，无需处理
    if (res.destroyed) {
      return;
    }

    // 如果响应头已发送，只能结束响应
    if (res.headersSent) {
      res.end();
      return;
    }

    // 设置错误状态码并发送错误信息
    res.statusCode = HttpStatus.BAD_REQUEST;
    res.send(err.message);
  };

  /**
   * 错误日志记录回调函数
   *
   * 当文件流处理过程中发生错误时，
   * 使用此函数记录错误日志。
   * 默认使用内置的 Logger 记录错误。
   *
   * @param err - 发生的错误对象
   */
  protected logError: (err: Error) => void = (err: Error) => {
    this.logger.error(err);
  };

  /**
   * 创建 StreamableFile 实例（Buffer 重载）
   *
   * @param buffer - Uint8Array 或 Buffer 数据
   * @param options - 可选的配置选项
   */
  constructor(buffer: Uint8Array, options?: StreamableFileOptions);

  /**
   * 创建 StreamableFile 实例（Readable 重载）
   *
   * @param readable - Node.js 可读流
   * @param options - 可选的配置选项
   */
  constructor(readable: Readable, options?: StreamableFileOptions);

  /**
   * 构造函数实现
   *
   * 根据传入参数的类型，创建或使用可读流：
   * - 如果是 Uint8Array/Buffer：创建新的 Readable 流并推入数据
   * - 如果是 Readable 流：直接使用该流
   *
   * @param bufferOrReadStream - Buffer 数据或可读流
   * @param options - 配置选项，包含 type、disposition、length 等
   */
  constructor(
    bufferOrReadStream: Uint8Array | Readable,
    readonly options: StreamableFileOptions = {},
  ) {
    // 处理 Uint8Array（包括 Buffer）类型
    if (types.isUint8Array(bufferOrReadStream)) {
      // 创建新的可读流
      this.stream = new Readable();
      // 将数据推入流中
      this.stream.push(bufferOrReadStream);
      // 推入 null 表示流结束
      this.stream.push(null);
      // 如果未指定长度，自动设置为 buffer 的长度
      this.options.length ??= bufferOrReadStream.length;
    }
    // 处理 Readable 流类型（通过检查 pipe 方法判断）
    else if (bufferOrReadStream.pipe && isFunction(bufferOrReadStream.pipe)) {
      this.stream = bufferOrReadStream;
    }
  }

  /**
   * 获取底层可读流
   *
   * 返回内部存储的 Readable 流实例，
   * 通常由框架内部调用以进行数据传输。
   *
   * @returns 可读流实例
   *
   * @example
   * ```typescript
   * const streamable = new StreamableFile(buffer);
   * const readableStream = streamable.getStream();
   *
   * // 可以手动处理流
   * readableStream.on('data', (chunk) => {
   *   console.log('收到数据块:', chunk.length, '字节');
   * });
   * ```
   */
  getStream(): Readable {
    return this.stream;
  }

  /**
   * 获取 HTTP 响应头信息
   *
   * 返回一个包含文件流相关 HTTP 头的对象，
   * 框架会使用这些信息设置响应头。
   *
   * @returns 包含 type、disposition 和 length 的对象
   *
   * @example
   * ```typescript
   * const streamable = new StreamableFile(buffer, {
   *   type: 'application/pdf',
   *   disposition: 'attachment; filename="doc.pdf"',
   *   length: 1024,
   * });
   *
   * const headers = streamable.getHeaders();
   * console.log(headers);
   * // 输出: { type: 'application/pdf', disposition: 'attachment; filename="doc.pdf"', length: 1024 }
   * ```
   */
  getHeaders() {
    const {
      type = 'application/octet-stream',
      disposition = undefined,
      length = undefined,
    } = this.options;
    return {
      type,
      disposition,
      length,
    };
  }

  /**
   * 获取当前的错误处理器
   *
   * 返回当前设置的错误处理回调函数。
   *
   * @returns 错误处理函数
   */
  get errorHandler(): (
    err: Error,
    response: StreamableHandlerResponse,
  ) => void {
    return this.handleError;
  }

  /**
   * 设置自定义错误处理器
   *
   * 替换默认的错误处理逻辑，允许实现自定义的错误响应行为。
   *
   * @param handler - 自定义错误处理函数
   * @returns 返回当前实例，支持链式调用
   *
   * @example
   * ```typescript
   * const streamable = new StreamableFile(fileStream)
   *   .setErrorHandler((err, res) => {
   *     if (!res.destroyed && !res.headersSent) {
   *       res.statusCode = 500;
   *       res.send(JSON.stringify({
   *         error: '文件传输失败',
   *         message: err.message,
   *       }));
   *     }
   *   });
   * ```
   */
  setErrorHandler(
    handler: (err: Error, response: StreamableHandlerResponse) => void,
  ) {
    this.handleError = handler;
    return this;
  }

  /**
   * 获取当前的错误日志记录器
   *
   * 返回当前设置的错误日志记录函数。
   *
   * @returns 错误日志记录函数
   */
  get errorLogger() {
    return this.logError;
  }

  /**
   * 设置自定义错误日志记录器
   *
   * 替换默认的错误日志记录逻辑，允许使用自定义的日志系统。
   *
   * @param handler - 自定义错误日志记录函数
   * @returns 返回当前实例，支持链式调用
   *
   * @example
   * ```typescript
   * const streamable = new StreamableFile(fileStream)
   *   .setErrorLogger((err) => {
   *     // 使用自定义日志系统
   *     myLogger.error('StreamableFile 错误', {
   *       message: err.message,
   *       stack: err.stack,
   *       timestamp: new Date().toISOString(),
   *     });
   *   });
   * ```
   */
  setErrorLogger(handler: (err: Error) => void) {
    this.logError = handler;
    return this;
  }
}
