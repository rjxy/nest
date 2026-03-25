/**
 * 流处理器响应接口
 *
 * 该接口定义了处理文件流响应时所需的底层 HTTP 响应对象的抽象。
 * 主要用于 StreamableFile 在处理错误时与底层 HTTP 响应进行交互。
 *
 * @remarks
 * 这个接口是对 Node.js 原生 HTTP 响应对象的简化抽象，
 * 只包含处理文件流所必需的属性和方法。
 *
 * @example
 * 在自定义错误处理器中使用：
 * ```typescript
 * import { StreamableFile, StreamableHandlerResponse } from '@nestjs/common';
 *
 * const streamableFile = new StreamableFile(buffer);
 * streamableFile.setErrorHandler((err: Error, res: StreamableHandlerResponse) => {
 *   // 检查响应是否已被销毁
 *   if (res.destroyed) {
 *     console.log('连接已断开');
 *     return;
 *   }
 *
 *   // 检查响应头是否已发送
 *   if (res.headersSent) {
 *     res.end();
 *     return;
 *   }
 *
 *   // 设置错误状态码并发送错误信息
 *   res.statusCode = 500;
 *   res.send('文件读取失败');
 * });
 * ```
 *
 * @publicApi
 */
export interface StreamableHandlerResponse {
  /**
   * 连接销毁状态
   *
   * 当客户端断开连接或连接被强制关闭时，该值为 `true`。
   * 在发送响应之前应检查此属性，避免向已断开的连接发送数据。
   */
  destroyed: boolean;

  /**
   * 响应头发送状态
   *
   * 当 HTTP 响应头已经发送给客户端时，该值为 `true`。
   * 一旦响应头已发送，就无法再修改状态码或添加新的响应头。
   */
  headersSent: boolean;

  /**
   * HTTP 状态码
   *
   * 当响应头被刷新（发送）时，将使用此状态码。
   * 可以在响应头发送之前修改此值来设置自定义状态码。
   *
   * @example
   * ```typescript
   * res.statusCode = 404;  // 设置为"未找到"状态
   * res.statusCode = 500;  // 设置为"服务器内部错误"状态
   * ```
   */
  statusCode: number;

  /**
   * 发送 HTTP 响应体
   *
   * 向客户端发送响应内容。通常用于发送错误消息或简单的文本响应。
   *
   * @param body - 要发送的响应体内容（字符串格式）
   *
   * @example
   * ```typescript
   * res.send('文件不存在');
   * res.send(JSON.stringify({ error: '读取失败' }));
   * ```
   */
  send: (body: string) => void;

  /**
   * 结束 HTTP 响应
   *
   * 通知服务器所有响应头和响应体已发送完毕，
   * 服务器应当认为本次响应已完成。
   *
   * @remarks
   * 在流式传输过程中发生错误且响应头已发送时，
   * 应调用此方法来正确关闭响应。
   */
  end: () => void;
}
