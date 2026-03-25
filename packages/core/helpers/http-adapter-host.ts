import { Observable, ReplaySubject, Subject } from 'rxjs';
import { AbstractHttpAdapter } from '../adapters/http-adapter';

/**
 * HttpAdapterHost（HTTP 适配器宿主）
 *
 * 封装底层平台特定的 HTTP 适配器（如 Express 或 Fastify）。
 * HTTP 适配器是对原生 HTTP 服务器库的包装，提供统一的接口。
 *
 * 主要功能：
 * 1. 提供对底层 HTTP 适配器的访问
 * 2. 提供应用生命周期事件的 Observable
 * 3. 追踪应用的初始化和监听状态
 *
 * 使用场景：
 * - 在异常过滤器中访问底层 HTTP 框架
 * - 在中间件中获取原生请求/响应对象
 * - 监听应用启动事件
 *
 * @see [HTTP 适配器文档](https://docs.nestjs.com/faq/http-adapter)
 *
 * @example
 * ```typescript
 * // 在服务中注入 HttpAdapterHost
 * @Injectable()
 * export class MyService {
 *   constructor(private readonly httpAdapterHost: HttpAdapterHost) {}
 *
 *   getExpressApp() {
 *     // 获取底层 Express 应用实例
 *     const { httpAdapter } = this.httpAdapterHost;
 *     return httpAdapter.getInstance();
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在异常过滤器中使用
 * @Catch()
 * export class AllExceptionsFilter implements ExceptionFilter {
 *   constructor(private readonly httpAdapterHost: HttpAdapterHost) {}
 *
 *   catch(exception: unknown, host: ArgumentsHost): void {
 *     const { httpAdapter } = this.httpAdapterHost;
 *     const ctx = host.switchToHttp();
 *
 *     const httpStatus = exception instanceof HttpException
 *       ? exception.getStatus()
 *       : HttpStatus.INTERNAL_SERVER_ERROR;
 *
 *     const responseBody = {
 *       statusCode: httpStatus,
 *       timestamp: new Date().toISOString(),
 *       path: httpAdapter.getRequestUrl(ctx.getRequest()),
 *     };
 *
 *     httpAdapter.reply(ctx.getResponse(), responseBody, httpStatus);
 *   }
 * }
 * ```
 */
export class HttpAdapterHost<
  T extends AbstractHttpAdapter = AbstractHttpAdapter,
> {
  /**
   * 底层 HTTP 适配器实例
   */
  private _httpAdapter?: T;

  /**
   * 监听事件主题
   * 当应用开始监听请求时发出事件
   */
  private _listen$ = new Subject<void>();

  /**
   * 初始化事件主题
   * 使用 ReplaySubject 确保后订阅者也能收到初始化事件
   */
  private _init$ = new ReplaySubject<void>();

  /**
   * 应用是否正在监听请求
   */
  private isListening = false;

  /**
   * 设置 HTTP 适配器
   *
   * 当适配器被设置时，会触发初始化事件。
   *
   * @param httpAdapter - HTTP 适配器实例
   *
   * @example
   * ```typescript
   * // 框架内部设置适配器
   * const host = new HttpAdapterHost();
   * host.httpAdapter = new ExpressAdapter(express());
   * ```
   */
  set httpAdapter(httpAdapter: T) {
    this._httpAdapter = httpAdapter;

    // 发出初始化完成事件
    this._init$.next();
    this._init$.complete();
  }

  /**
   * 获取 HTTP 适配器
   *
   * @returns HTTP 适配器实例
   *
   * @example
   * ```typescript
   * const httpAdapter = adapterHost.httpAdapter;
   * const expressApp = httpAdapter.getInstance();
   *
   * // 使用底层框架的原生方法
   * expressApp.set('trust proxy', true);
   * ```
   */
  get httpAdapter(): T {
    return this._httpAdapter as T;
  }

  /**
   * 监听事件 Observable
   *
   * 当 HTTP 应用开始监听传入请求时发出事件。
   * 可用于在应用完全启动后执行某些操作。
   *
   * @returns 监听事件的 Observable
   *
   * @example
   * ```typescript
   * @Injectable()
   * export class StartupService implements OnModuleInit {
   *   constructor(private readonly httpAdapterHost: HttpAdapterHost) {}
   *
   *   onModuleInit() {
   *     this.httpAdapterHost.listen$.subscribe(() => {
   *       console.log('应用已开始监听请求！');
   *       // 执行启动后的初始化操作
   *       this.sendReadySignal();
   *     });
   *   }
   * }
   * ```
   */
  get listen$(): Observable<void> {
    return this._listen$.asObservable();
  }

  /**
   * 初始化事件 Observable
   *
   * 当 HTTP 适配器被初始化时发出事件。
   * 使用 ReplaySubject 确保即使在事件发出后订阅也能收到事件。
   *
   * @returns 初始化事件的 Observable
   *
   * @example
   * ```typescript
   * @Injectable()
   * export class EarlyService {
   *   constructor(private readonly httpAdapterHost: HttpAdapterHost) {
   *     // 等待适配器初始化完成
   *     this.httpAdapterHost.init$.subscribe(() => {
   *       console.log('HTTP 适配器已初始化');
   *       const adapter = this.httpAdapterHost.httpAdapter;
   *       // 现在可以安全使用适配器
   *     });
   *   }
   * }
   * ```
   */
  get init$(): Observable<void> {
    return this._init$.asObservable();
  }

  /**
   * 设置应用的监听状态
   *
   * 当设置为 true 时，会触发监听事件。
   *
   * @param listening - 是否正在监听
   */
  set listening(listening: boolean) {
    this.isListening = listening;

    if (listening) {
      this._listen$.next();
      this._listen$.complete();
    }
  }

  /**
   * 获取应用是否正在监听请求
   *
   * @returns 如果应用正在监听请求返回 true
   *
   * @example
   * ```typescript
   * if (httpAdapterHost.listening) {
   *   console.log('服务器正在运行');
   * } else {
   *   console.log('服务器尚未启动');
   * }
   * ```
   */
  get listening(): boolean {
    return this.isListening;
  }
}
