/**
 * Server-Sent Events 流
 *
 * 本文件实现了 SSE（Server-Sent Events）流处理类。
 * 将消息转换为 W3C 事件流格式，用于服务器向客户端推送实时数据。
 *
 * @module router/sse-stream
 *
 * SSE 事件流格式规范：
 * https://html.spec.whatwg.org/multipage/server-sent-events.html
 *
 * 消息格式示例：
 * ```
 * event: message
 * id: 1
 * retry: 10000
 * data: {"user": "john"}
 *
 * ```
 *
 * 每条消息以空行分隔，支持以下字段：
 * - event: 事件类型
 * - id: 事件 ID
 * - retry: 重连时间（毫秒）
 * - data: 消息数据（可多行）
 */

import { MessageEvent } from '@nestjs/common/interfaces';
import { isObject } from '@nestjs/common/utils/shared.utils';
import { IncomingMessage, OutgoingHttpHeaders } from 'http';
import { Transform } from 'stream';

/**
 * 将数据转换为 SSE data 字段格式
 *
 * 处理多行数据，每行添加 "data: " 前缀。
 *
 * @param data - 要转换的数据
 * @returns SSE data 格式的字符串
 */
function toDataString(data: string | object): string {
  /**
   * 对象类型先 JSON 序列化
   */
  if (isObject(data)) {
    return toDataString(JSON.stringify(data));
  }

  /**
   * 处理多行文本，每行添加 "data: " 前缀
   */
  return data
    .split(/\r\n|\r|\n/)
    .map(line => `data: ${line}\n`)
    .join('');
}

/**
 * 附加响应头类型
 *
 * 定义可以添加到 SSE 响应的额外头部。
 */
export type AdditionalHeaders = Record<
  string,
  string[] | string | number | undefined
>;

/**
 * 读取头部接口
 *
 * 定义获取响应头的方法。
 */
interface ReadHeaders {
  getHeaders?(): AdditionalHeaders;
}

/**
 * 写入头部接口
 *
 * 定义写入响应头的方法。
 */
interface WriteHeaders {
  /**
   * 流是否已结束写入
   */
  writableEnded?: boolean;

  /**
   * 写入响应头
   */
  writeHead?(
    statusCode: number,
    reasonPhrase?: string,
    headers?: OutgoingHttpHeaders,
  ): void;
  writeHead?(statusCode: number, headers?: OutgoingHttpHeaders): void;

  /**
   * 刷新响应头
   */
  flushHeaders?(): void;
}

/**
 * 可写头部流类型
 *
 * 组合 Node.js 可写流和响应头写入能力。
 */
export type WritableHeaderStream = NodeJS.WritableStream & WriteHeaders;

/**
 * 头部流类型
 *
 * 组合读写头部能力的流类型。
 */
export type HeaderStream = WritableHeaderStream & ReadHeaders;

/**
 * SSE 流类
 *
 * 继承自 Transform 流，将消息对象转换为 W3C 事件流格式。
 * 基于 https://github.com/EventSource/node-ssestream 改编
 *
 * @class SseStream
 * @extends {Transform}
 *
 * 消息对象属性：
 * - data: 消息数据（字符串或对象，对象会被 JSON 序列化）
 * - type: 事件类型（可选）
 * - id: 事件 ID（可选）
 * - retry: 重连间隔（可选）
 *
 * 使用示例：
 * ```typescript
 * @Sse('events')
 * events(): Observable<MessageEvent> {
 *   return interval(1000).pipe(
 *     map(num => ({
 *       data: { count: num },
 *       type: 'counter',
 *       id: String(num),
 *     }))
 *   );
 * }
 * ```
 *
 * 客户端接收：
 * ```javascript
 * const eventSource = new EventSource('/events');
 * eventSource.addEventListener('counter', (event) => {
 *   const data = JSON.parse(event.data);
 *   console.log(data.count);
 * });
 * ```
 */
export class SseStream extends Transform {
  /**
   * 最后一个事件 ID
   */
  private lastEventId: number | null = null;

  /**
   * 构造函数
   *
   * @param req - 可选的 HTTP 请求对象，用于优化 socket 配置
   */
  constructor(req?: IncomingMessage) {
    super({ objectMode: true });

    /**
     * 优化 socket 配置用于流式传输
     */
    if (req && req.socket) {
      /**
       * 保持连接活跃
       */
      req.socket.setKeepAlive(true);

      /**
       * 禁用 Nagle 算法，立即发送数据
       */
      req.socket.setNoDelay(true);

      /**
       * 禁用超时
       */
      req.socket.setTimeout(0);
    }
  }

  /**
   * 管道到目标流
   *
   * 覆写 pipe 方法，设置 SSE 必要的响应头。
   *
   * @param destination - 目标流（通常是 HTTP 响应）
   * @param options - 管道选项
   * @returns 目标流
   */
  pipe<T extends WritableHeaderStream>(
    destination: T,
    options?: {
      additionalHeaders?: AdditionalHeaders;
      statusCode?: number;
      end?: boolean;
    },
  ): T {
    if (destination.writeHead) {
      const statusCode = options?.statusCode ?? 200;

      /**
       * 设置 SSE 必要的响应头
       */
      destination.writeHead(statusCode, {
        ...options?.additionalHeaders,
        /**
         * SSE 内容类型
         * 参考: https://github.com/dunglas/mercure/blob/master/hub/subscribe.go#L124-L130
         */
        'Content-Type': 'text/event-stream',

        /**
         * 保持连接
         */
        Connection: 'keep-alive',

        /**
         * 禁用缓存（兼容旧浏览器和代理）
         */
        'Cache-Control':
          'private, no-cache, no-store, must-revalidate, max-age=0, no-transform',
        Pragma: 'no-cache',
        Expire: '0',

        /**
         * NGINX 支持
         * https://www.nginx.com/resources/wiki/start/topics/examples/x-accel/#x-accel-buffering
         */
        'X-Accel-Buffering': 'no',
      });

      /**
       * 立即刷新头部
       */
      destination.flushHeaders?.();
    }

    /**
     * 写入初始换行符
     */
    destination.write('\n');

    return super.pipe(destination, options);
  }

  /**
   * 转换消息
   *
   * Transform 流的核心方法，将消息对象转换为 SSE 格式字符串。
   *
   * @param message - 消息事件对象
   * @param encoding - 编码（未使用）
   * @param callback - 完成回调
   */
  _transform(
    message: MessageEvent,
    encoding: string,
    callback: (error?: Error | null, data?: any) => void,
  ) {
    /**
     * 构建 SSE 消息字符串
     */
    let data = message.type ? `event: ${message.type}\n` : '';
    data += message.id ? `id: ${message.id}\n` : '';
    data += message.retry ? `retry: ${message.retry}\n` : '';
    data += message.data ? toDataString(message.data) : '';

    /**
     * 消息以空行结束
     */
    data += '\n';

    this.push(data);
    callback();
  }

  /**
   * 写入消息（带背压处理）
   *
   * 调用 write 方法并正确处理流的背压（drain）。
   *
   * @param message - 消息事件对象
   * @param cb - 完成回调
   */
  writeMessage(
    message: MessageEvent,
    cb: (error: Error | null | undefined) => void,
  ) {
    /**
     * 如果没有 ID，自动生成递增 ID
     */
    if (!message.id) {
      this.lastEventId!++;
      message.id = this.lastEventId!.toString();
    }

    /**
     * 写入消息，处理背压
     */
    if (!this.write(message, 'utf-8')) {
      /**
       * 缓冲区满，等待 drain 事件
       */
      this.once('drain', cb);
    } else {
      /**
       * 直接完成
       */
      process.nextTick(cb);
    }
  }
}
