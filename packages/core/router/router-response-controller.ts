/**
 * 路由响应控制器
 *
 * 本文件实现了路由响应控制器，负责处理各种类型的 HTTP 响应，
 * 包括普通响应、重定向、模板渲染和 Server-Sent Events（SSE）。
 *
 * @module router/router-response-controller
 *
 * 支持的响应类型：
 * 1. 普通 JSON/文本响应
 * 2. 重定向响应（302/301 等）
 * 3. 模板渲染响应
 * 4. Server-Sent Events 流式响应
 */

import {
  HttpServer,
  HttpStatus,
  Logger,
  RequestMethod,
  MessageEvent,
} from '@nestjs/common';
import { isObject } from '@nestjs/common/utils/shared.utils';
import { IncomingMessage } from 'http';
import { EMPTY, lastValueFrom, Observable, isObservable } from 'rxjs';
import { catchError, concatMap, map } from 'rxjs/operators';
import {
  AdditionalHeaders,
  WritableHeaderStream,
  SseStream,
} from './sse-stream';

/**
 * 自定义响应头接口
 *
 * 描述通过 @Header() 装饰器设置的响应头。
 *
 * @interface CustomHeader
 */
export interface CustomHeader {
  /**
   * 响应头名称
   */
  name: string;

  /**
   * 响应头值（可以是静态值或返回值的函数）
   */
  value: string | (() => string);
}

/**
 * 重定向响应接口
 *
 * 描述通过 @Redirect() 装饰器配置的重定向信息。
 *
 * @interface RedirectResponse
 */
export interface RedirectResponse {
  /**
   * 重定向目标 URL
   */
  url: string;

  /**
   * HTTP 状态码（默认 302）
   */
  statusCode?: number;
}

/**
 * 路由响应控制器类
 *
 * 处理各种类型的 HTTP 响应，封装了与 HTTP 适配器的交互逻辑。
 *
 * @class RouterResponseController
 */
export class RouterResponseController {
  /**
   * 日志记录器
   */
  private readonly logger = new Logger(RouterResponseController.name);

  /**
   * 构造函数
   *
   * @param applicationRef - HTTP 适配器引用
   */
  constructor(private readonly applicationRef: HttpServer) {}

  /**
   * 发送响应
   *
   * 将结果数据发送到客户端。
   *
   * @param result - 响应数据
   * @param response - 响应对象
   * @param httpStatusCode - HTTP 状态码
   */
  public async apply<TInput = any, TResponse = any>(
    result: TInput,
    response: TResponse,
    httpStatusCode?: number,
  ) {
    return this.applicationRef.reply(response, result, httpStatusCode);
  }

  /**
   * 处理重定向响应
   *
   * 将请求重定向到指定 URL。
   *
   * @param resultOrDeferred - 响应数据（可以是 Promise 或 Observable）
   * @param response - 响应对象
   * @param redirectResponse - 重定向配置
   */
  public async redirect<TInput = any, TResponse = any>(
    resultOrDeferred: TInput,
    response: TResponse,
    redirectResponse: RedirectResponse,
  ) {
    /**
     * 等待异步结果
     */
    const result = await this.transformToResult(resultOrDeferred);

    /**
     * 确定状态码（优先使用返回值中的状态码）
     */
    const statusCode =
      result && result.statusCode
        ? result.statusCode
        : redirectResponse.statusCode
          ? redirectResponse.statusCode
          : HttpStatus.FOUND;

    /**
     * 确定重定向 URL（优先使用返回值中的 URL）
     */
    const url = result && result.url ? result.url : redirectResponse.url;

    this.applicationRef.redirect(response, statusCode, url);
  }

  /**
   * 渲染模板响应
   *
   * 使用模板引擎渲染视图。
   *
   * @param resultOrDeferred - 模板数据
   * @param response - 响应对象
   * @param template - 模板名称
   */
  public async render<TInput = unknown, TResponse = unknown>(
    resultOrDeferred: TInput,
    response: TResponse,
    template: string,
  ) {
    const result = await this.transformToResult(resultOrDeferred);
    return this.applicationRef.render(response, template, result);
  }

  /**
   * 转换为结果值
   *
   * 处理 Observable 类型的返回值，等待其完成并获取最终值。
   *
   * @param resultOrDeferred - 结果或延迟结果
   * @returns 最终结果值
   */
  public async transformToResult(resultOrDeferred: any) {
    if (isObservable(resultOrDeferred)) {
      return lastValueFrom(resultOrDeferred);
    }
    return resultOrDeferred;
  }

  /**
   * 根据 HTTP 方法获取默认状态码
   *
   * POST 请求默认返回 201 Created，其他请求返回 200 OK。
   *
   * @param requestMethod - HTTP 请求方法
   * @returns 默认状态码
   */
  public getStatusByMethod(requestMethod: RequestMethod): number {
    switch (requestMethod) {
      case RequestMethod.POST:
        return HttpStatus.CREATED;
      default:
        return HttpStatus.OK;
    }
  }

  /**
   * 设置响应头
   *
   * 批量设置自定义响应头。
   *
   * @param response - 响应对象
   * @param headers - 响应头数组
   */
  public setHeaders<TResponse = unknown>(
    response: TResponse,
    headers: CustomHeader[],
  ) {
    headers.forEach(({ name, value }) =>
      this.applicationRef.setHeader(
        response,
        name,
        typeof value === 'function' ? value() : value,
      ),
    );
  }

  /**
   * 设置响应状态码
   *
   * @param response - 响应对象
   * @param statusCode - HTTP 状态码
   */
  public setStatus<TResponse = unknown>(
    response: TResponse,
    statusCode: number,
  ) {
    this.applicationRef.status(response, statusCode);
  }

  /**
   * 处理 Server-Sent Events 响应
   *
   * 将 Observable 流转换为 SSE 格式并发送给客户端。
   *
   * @param result - Observable 结果流
   * @param response - 响应对象
   * @param request - 请求对象
   * @param options - 附加选项
   */
  public async sse<
    TInput extends Observable<unknown> = any,
    TResponse extends WritableHeaderStream = any,
    TRequest extends IncomingMessage = any,
  >(
    result: TInput | Promise<TInput>,
    response: TResponse,
    request: TRequest,
    options?: { additionalHeaders: AdditionalHeaders },
  ) {
    /**
     * 如果响应已结束，直接返回
     */
    if (response.writableEnded) {
      return;
    }

    /**
     * 等待 Observable 结果
     */
    const observableResult = await Promise.resolve(result);

    /**
     * 验证结果是否为 Observable
     */
    this.assertObservable(observableResult);

    /**
     * 创建 SSE 流
     */
    const stream = new SseStream(request);

    /**
     * 从响应中提取自定义状态码
     */
    const customStatusCode = (response as any).statusCode;
    const pipeOptions =
      typeof customStatusCode !== 'undefined'
        ? { ...options, statusCode: customStatusCode }
        : options;

    /**
     * 将 SSE 流管道到响应
     */
    stream.pipe(response, pipeOptions);

    /**
     * 订阅 Observable 并发送消息
     */
    const subscription = observableResult
      .pipe(
        /**
         * 转换为 MessageEvent 格式
         */
        map((message): MessageEvent => {
          if (isObject(message)) {
            return message as MessageEvent;
          }

          return { data: message as object | string };
        }),
        /**
         * 顺序写入消息
         */
        concatMap(
          message =>
            new Promise<void>(resolve =>
              stream.writeMessage(message, () => resolve()),
            ),
        ),
        /**
         * 错误处理
         */
        catchError(err => {
          const data = err instanceof Error ? err.message : err;
          stream.writeMessage({ type: 'error', data }, writeError => {
            if (writeError) {
              this.logger.error(writeError);
            }
          });

          return EMPTY;
        }),
      )
      .subscribe({
        /**
         * 流完成时结束响应
         */
        complete: () => {
          response.end();
        },
      });

    /**
     * 客户端断开连接时取消订阅
     */
    request.on('close', () => {
      subscription.unsubscribe();
      if (!stream.writableEnded) {
        stream.end();
      }
    });
  }

  /**
   * 断言值为 Observable
   *
   * SSE 处理要求返回值必须是 Observable。
   *
   * @param value - 要检查的值
   * @throws {ReferenceError} 如果值不是 Observable
   */
  private assertObservable(value: any) {
    if (!isObservable(value)) {
      throw new ReferenceError(
        '使用 Server-Sent Events (SSE) 必须返回 Observable 流。',
      );
    }
  }
}
