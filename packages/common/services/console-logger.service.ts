/**
 * @fileoverview NestJS 控制台日志服务
 *
 * 本文件实现了 NestJS 框架的核心日志服务 ConsoleLogger，提供了功能丰富的控制台日志输出能力。
 *
 * ## 核心功能
 * - 支持多种日志级别：log、error、warn、debug、verbose、fatal
 * - 支持彩色输出和 JSON 格式输出
 * - 支持时间戳和上下文信息
 * - 支持对象深度检查和格式化
 *
 * ## 使用示例
 *
 * ### 基础使用
 * ```typescript
 * import { ConsoleLogger } from '@nestjs/common';
 *
 * // 创建日志实例
 * const logger = new ConsoleLogger('MyService');
 *
 * // 输出不同级别的日志
 * logger.log('这是一条普通日志');
 * logger.error('这是一条错误日志', errorStack);
 * logger.warn('这是一条警告日志');
 * logger.debug('这是一条调试日志');
 * logger.verbose('这是一条详细日志');
 * logger.fatal('这是一条致命错误日志');
 * ```
 *
 * ### 在服务中使用
 * ```typescript
 * import { Injectable, ConsoleLogger } from '@nestjs/common';
 *
 * @Injectable()
 * export class MyService {
 *   private readonly logger = new ConsoleLogger(MyService.name);
 *
 *   doSomething() {
 *     this.logger.log('执行某个操作');
 *     try {
 *       // 业务逻辑
 *     } catch (error) {
 *       this.logger.error('操作失败', error.stack);
 *     }
 *   }
 * }
 * ```
 *
 * ### 配置选项
 * ```typescript
 * const logger = new ConsoleLogger('MyApp', {
 *   logLevels: ['error', 'warn', 'log'],  // 只启用特定级别
 *   timestamp: true,                        // 显示时间戳差值
 *   json: true,                             // JSON 格式输出
 *   colors: false,                          // 禁用颜色
 * });
 * ```
 *
 * ### 作为应用全局日志器
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { ConsoleLogger } from '@nestjs/common';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule, {
 *     logger: new ConsoleLogger('App', {
 *       logLevels: ['error', 'warn', 'log'],
 *       timestamp: true,
 *     }),
 *   });
 *   await app.listen(3000);
 * }
 * ```
 *
 * @module @nestjs/common/services
 * @see {@link LoggerService} 日志服务接口
 */

import { inspect, InspectOptions } from 'util';
import { Injectable, Optional } from '../decorators/core';
import { clc, yellow, isColorAllowed } from '../utils/cli-colors.util';
import {
  isFunction,
  isPlainObject,
  isString,
  isUndefined,
} from '../utils/shared.utils';
import { LoggerService, LogLevel } from './logger.service';
import { isLogLevelEnabled } from './utils/is-log-level-enabled.util';

/**
 * 对象检查的默认递归深度
 *
 * 该值用于 Node.js util.inspect() 方法，控制嵌套对象的显示深度。
 * 设置为 5 意味着最多显示 5 层嵌套的对象属性。
 *
 * @example
 * // 深度为 5 的对象显示
 * {
 *   level1: {
 *     level2: {
 *       level3: {
 *         level4: {
 *           level5: { ... }  // 更深层次显示为 [Object]
 *         }
 *       }
 *     }
 *   }
 * }
 */
const DEFAULT_DEPTH = 5;

/**
 * 控制台日志器配置选项接口
 *
 * 该接口定义了 ConsoleLogger 的所有可配置项，允许开发者根据需求
 * 自定义日志的输出格式、颜色、级别等行为。
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * // 基础配置示例
 * const options: ConsoleLoggerOptions = {
 *   logLevels: ['error', 'warn', 'log'],
 *   timestamp: true,
 *   prefix: 'MyApp',
 * };
 *
 * // JSON 格式输出配置
 * const jsonOptions: ConsoleLoggerOptions = {
 *   json: true,
 *   compact: true,
 *   colors: false,
 * };
 *
 * // 详细调试配置
 * const debugOptions: ConsoleLoggerOptions = {
 *   logLevels: ['debug', 'verbose', 'log', 'warn', 'error'],
 *   depth: 10,
 *   showHidden: true,
 *   maxArrayLength: 200,
 * };
 * ```
 */
export interface ConsoleLoggerOptions {
  /**
   * 启用的日志级别列表
   *
   * 只有在此列表中的日志级别才会被输出。
   * 默认启用所有级别：['log', 'error', 'warn', 'debug', 'verbose', 'fatal']
   *
   * @example
   * ```typescript
   * // 只在生产环境输出错误和警告
   * logLevels: ['error', 'warn']
   *
   * // 开发环境输出所有日志
   * logLevels: ['log', 'error', 'warn', 'debug', 'verbose', 'fatal']
   * ```
   */
  logLevels?: LogLevel[];

  /**
   * 是否显示时间戳差值
   *
   * 启用后，会在每条日志后显示与上一条日志的时间间隔（毫秒）。
   * 这对于性能分析和调试非常有用。
   *
   * 注意：当 `json` 选项启用时，此选项不生效。
   *
   * @default false
   *
   * @example
   * ```typescript
   * // 输出示例（启用 timestamp）
   * // [Nest] 12345  - 2024/01/15, 10:30:00     LOG [AppService] 处理请求 +150ms
   * // [Nest] 12345  - 2024/01/15, 10:30:00     LOG [AppService] 完成处理 +50ms
   * ```
   */
  timestamp?: boolean;

  /**
   * 日志消息的前缀
   *
   * 显示在进程 ID 之前，用于标识应用程序。
   *
   * 注意：当 `json` 选项启用时，此选项不生效。
   *
   * @default 'Nest'
   *
   * @example
   * ```typescript
   * prefix: 'MyApp'
   * // 输出：[MyApp] 12345  - 2024/01/15, 10:30:00 ...
   * ```
   */
  prefix?: string;

  /**
   * 是否以 JSON 格式输出日志
   *
   * 启用后，日志将以结构化的 JSON 格式输出，便于日志聚合工具（如 ELK、Splunk）解析。
   *
   * @default false
   *
   * @example
   * ```typescript
   * // JSON 格式输出示例
   * // {"level":"log","pid":12345,"timestamp":1705304400000,"message":"Hello","context":"AppService"}
   * ```
   */
  json?: boolean;

  /**
   * 是否启用彩色输出
   *
   * 不同日志级别会使用不同的颜色：
   * - log: 绿色
   * - error: 红色
   * - warn: 黄色
   * - debug: 洋红色
   * - verbose: 青色
   * - fatal: 粗体
   *
   * @default json 禁用时为 true，否则为 false
   */
  colors?: boolean;

  /**
   * 日志器的上下文标识
   *
   * 通常设置为类名或模块名，用于标识日志来源。
   *
   * @example
   * ```typescript
   * context: 'UserService'
   * // 输出：[Nest] 12345  - ... LOG [UserService] 用户登录
   * ```
   */
  context?: string;

  /**
   * 是否强制使用 console.log/console.error
   *
   * 默认情况下，ConsoleLogger 使用 process.stdout/stderr.write 输出日志。
   * 在某些测试环境（如 Jest）中，可能需要使用 console 方法来正确捕获输出。
   *
   * @default false
   *
   * @example
   * ```typescript
   * // Jest 测试环境配置
   * const logger = new ConsoleLogger('Test', { forceConsole: true });
   * ```
   */
  forceConsole?: boolean;

  /**
   * 是否紧凑输出
   *
   * - true: 将对象压缩到单行显示
   * - false: 对象以多行格式显示
   * - number: 指定最多 n 个内部元素合并到单行
   *
   * @default json 启用时为 true，否则为 false
   *
   * @example
   * ```typescript
   * // compact: true
   * // { name: 'John', age: 30 }
   *
   * // compact: false
   * // {
   * //   name: 'John',
   * //   age: 30
   * // }
   * ```
   */
  compact?: boolean | number;

  /**
   * 数组/Map/Set 等集合类型显示的最大元素数量
   *
   * 超出此数量的元素将显示为 "... N more items"。
   * 设置为 null 或 Infinity 显示所有元素。
   * 设置为 0 或负数不显示任何元素。
   *
   * @default 100
   *
   * @example
   * ```typescript
   * maxArrayLength: 10
   * // [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, ... 90 more items]
   * ```
   */
  maxArrayLength?: number;

  /**
   * 字符串显示的最大字符数
   *
   * 超出此长度的字符串将被截断。
   * 设置为 null 或 Infinity 显示完整字符串。
   *
   * @default 10000
   */
  maxStringLength?: number;

  /**
   * 是否对对象的键进行排序
   *
   * - true: 按字母顺序排序
   * - function: 自定义排序函数
   *
   * @default false
   *
   * @example
   * ```typescript
   * sorted: true
   * // { age: 30, name: 'John' }  // 按字母排序
   *
   * sorted: (a, b) => b.localeCompare(a)
   * // { name: 'John', age: 30 }  // 倒序排列
   * ```
   */
  sorted?: boolean | ((a: string, b: string) => number);

  /**
   * 对象递归检查的深度
   *
   * 控制嵌套对象的显示层级。超出深度的对象显示为 [Object]。
   * 设置为 Infinity 或 null 可递归到最大调用栈深度。
   *
   * @default 5
   */
  depth?: number;

  /**
   * 是否显示对象的隐藏属性
   *
   * 启用后，将显示对象的不可枚举属性、Symbol 属性，
   * 以及 WeakMap/WeakSet 的条目和用户定义的原型属性。
   *
   * @default false
   */
  showHidden?: boolean;

  /**
   * 单行显示的最大字符长度
   *
   * 超出此长度的内容将换行显示。
   * 设置为 Infinity 配合 compact: true 可强制单行输出。
   *
   * @default compact 为 true 时为 Infinity，否则为 80
   */
  breakLength?: number;
}

/**
 * 默认启用的日志级别列表
 *
 * 包含所有可用的日志级别，从最常用到最详细：
 * - log: 常规信息日志
 * - error: 错误日志
 * - warn: 警告日志
 * - debug: 调试日志
 * - verbose: 详细日志
 * - fatal: 致命错误日志
 */
const DEFAULT_LOG_LEVELS: LogLevel[] = [
  'log',
  'error',
  'warn',
  'debug',
  'verbose',
  'fatal',
];

/**
 * 日期时间格式化器
 *
 * 使用 Intl.DateTimeFormat API 创建，根据系统区域设置格式化日期时间。
 * 输出格式示例：2024/01/15, 10:30:45
 */
const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  day: '2-digit',
  month: '2-digit',
});

/**
 * NestJS 控制台日志服务类
 *
 * ConsoleLogger 是 NestJS 框架的默认日志实现，提供了丰富的日志输出功能。
 * 它实现了 LoggerService 接口，可以作为应用的全局日志器使用。
 *
 * ## 主要特性
 *
 * 1. **多日志级别支持**
 *    - log: 常规信息（绿色）
 *    - error: 错误信息（红色）
 *    - warn: 警告信息（黄色）
 *    - debug: 调试信息（洋红色）
 *    - verbose: 详细信息（青色）
 *    - fatal: 致命错误（粗体）
 *
 * 2. **灵活的输出格式**
 *    - 标准文本格式（带颜色）
 *    - JSON 结构化格式
 *    - 可配置的对象检查深度
 *
 * 3. **上下文管理**
 *    - 支持设置和重置日志上下文
 *    - 上下文自动继承
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * // 1. 基础实例化
 * const logger = new ConsoleLogger();
 * logger.log('Hello World');
 *
 * // 2. 带上下文实例化
 * const logger = new ConsoleLogger('UserService');
 * logger.log('用户登录成功');
 * // 输出: [Nest] 12345  - 2024/01/15, 10:30:00     LOG [UserService] 用户登录成功
 *
 * // 3. 带配置实例化
 * const logger = new ConsoleLogger({
 *   context: 'App',
 *   logLevels: ['error', 'warn'],
 *   timestamp: true,
 * });
 *
 * // 4. 在 NestJS 应用中使用
 * @Injectable()
 * export class CatsService {
 *   private readonly logger = new ConsoleLogger(CatsService.name);
 *
 *   findAll() {
 *     this.logger.log('查询所有猫咪');
 *     return this.catsRepository.findAll();
 *   }
 * }
 *
 * // 5. 作为全局日志器
 * const app = await NestFactory.create(AppModule, {
 *   logger: new ConsoleLogger('MyApp', { timestamp: true }),
 * });
 * ```
 *
 * @see {@link LoggerService} 日志服务接口定义
 * @see {@link ConsoleLoggerOptions} 配置选项接口
 */
@Injectable()
export class ConsoleLogger implements LoggerService {
  /**
   * 日志器配置选项
   *
   * 存储所有配置项，包括日志级别、颜色设置、输出格式等。
   * 可以通过构造函数传入，或在运行时动态修改。
   *
   * @protected
   */
  protected options: ConsoleLoggerOptions;

  /**
   * 当前日志上下文
   *
   * 用于标识日志来源，通常设置为类名或模块名。
   * 可以通过 setContext() 方法动态修改。
   *
   * @protected
   */
  protected context?: string;

  /**
   * 原始日志上下文
   *
   * 构造函数中设置的初始上下文，用于 resetContext() 恢复。
   *
   * @protected
   */
  protected originalContext?: string;

  /**
   * util.inspect() 方法的配置选项
   *
   * 控制对象在日志中的显示方式，包括深度、颜色、紧凑度等。
   *
   * @protected
   */
  protected inspectOptions: InspectOptions;

  /**
   * 上一条日志的时间戳（静态属性）
   *
   * 用于计算日志之间的时间差值。由于是静态属性，
   * 所有 ConsoleLogger 实例共享同一个时间戳。
   *
   * @protected
   * @static
   */
  protected static lastTimestampAt?: number;

  /**
   * 创建 ConsoleLogger 实例
   *
   * 支持多种构造方式：
   * - 无参数：使用默认配置
   * - 仅上下文：指定日志来源标识
   * - 仅配置：自定义日志行为
   * - 上下文 + 配置：同时指定来源和行为
   *
   * @example
   * ```typescript
   * // 方式 1: 无参数
   * const logger = new ConsoleLogger();
   *
   * // 方式 2: 仅上下文
   * const logger = new ConsoleLogger('MyService');
   *
   * // 方式 3: 仅配置
   * const logger = new ConsoleLogger({ timestamp: true, json: true });
   *
   * // 方式 4: 上下文 + 配置
   * const logger = new ConsoleLogger('MyService', {
   *   logLevels: ['error', 'warn'],
   *   timestamp: true,
   * });
   * ```
   */
  constructor();
  constructor(context: string);
  constructor(options: ConsoleLoggerOptions);
  constructor(context: string, options: ConsoleLoggerOptions);
  constructor(
    @Optional()
    contextOrOptions?: string | ConsoleLoggerOptions,
    @Optional()
    options?: ConsoleLoggerOptions,
  ) {
    // 解析构造函数参数，支持多种调用方式
    // eslint-disable-next-line prefer-const
    let [context, opts] = isString(contextOrOptions)
      ? [contextOrOptions, options] // 第一个参数是字符串，作为上下文
      : options
        ? [undefined, options] // 只传了 options
        : [contextOrOptions?.context, contextOrOptions]; // 从 options 中提取 context

    // 设置默认选项
    opts = opts ?? {};
    opts.logLevels ??= DEFAULT_LOG_LEVELS;
    opts.colors ??= opts.colors ?? (opts.json ? false : isColorAllowed());
    opts.prefix ??= 'Nest';

    this.options = opts;
    this.inspectOptions = this.getInspectOptions();

    // 保存上下文
    if (context) {
      this.context = context;
      this.originalContext = context;
    }
  }

  /**
   * 输出 'log' 级别的日志
   *
   * 用于记录常规信息，如操作成功、状态变化等。
   * 日志会以绿色显示（如果启用了颜色）。
   *
   * @param message - 日志消息，可以是字符串、对象或函数
   * @param context - 可选的上下文标识
   * @param optionalParams - 其他可选参数
   *
   * @example
   * ```typescript
   * const logger = new ConsoleLogger('UserService');
   *
   * // 简单消息
   * logger.log('用户登录成功');
   *
   * // 带上下文覆盖
   * logger.log('创建订单', 'OrderService');
   *
   * // 输出对象
   * logger.log({ userId: 1, action: 'login' });
   *
   * // 输出函数返回值（延迟求值）
   * logger.log(() => expensiveComputation());
   * ```
   */
  log(message: any, context?: string): void;
  log(message: any, ...optionalParams: [...any, string?]): void;
  log(message: any, ...optionalParams: any[]) {
    // 检查 log 级别是否启用
    if (!this.isLevelEnabled('log')) {
      return;
    }
    // 解析消息和上下文
    const { messages, context } = this.getContextAndMessagesToPrint([
      message,
      ...optionalParams,
    ]);
    // 输出日志
    this.printMessages(messages, context, 'log');
  }

  /**
   * 输出 'error' 级别的日志
   *
   * 用于记录错误信息，支持输出错误堆栈。
   * 日志会以红色显示（如果启用了颜色），并输出到 stderr。
   *
   * @param message - 错误消息
   * @param stackOrContext - 错误堆栈或上下文
   * @param context - 上下文（当第二个参数是堆栈时使用）
   *
   * @example
   * ```typescript
   * const logger = new ConsoleLogger('UserService');
   *
   * // 简单错误消息
   * logger.error('登录失败');
   *
   * // 带堆栈的错误
   * try {
   *   throw new Error('数据库连接失败');
   * } catch (error) {
   *   logger.error('操作失败', error.stack);
   * }
   *
   * // 带堆栈和自定义上下文
   * logger.error('请求超时', error.stack, 'HttpService');
   *
   * // 使用 Error 对象
   * const error = new Error('未知错误');
   * logger.error(error.message, error.stack);
   * ```
   */
  error(message: any, stackOrContext?: string): void;
  error(message: any, stack?: string, context?: string): void;
  error(message: any, ...optionalParams: [...any, string?, string?]): void;
  error(message: any, ...optionalParams: any[]) {
    // 检查 error 级别是否启用
    if (!this.isLevelEnabled('error')) {
      return;
    }
    // 解析消息、上下文和堆栈
    const { messages, context, stack } =
      this.getContextAndStackAndMessagesToPrint([message, ...optionalParams]);

    // 输出错误日志到 stderr
    this.printMessages(messages, context, 'error', 'stderr', stack);
    // 单独输出堆栈信息
    this.printStackTrace(stack!);
  }

  /**
   * 输出 'warn' 级别的日志
   *
   * 用于记录警告信息，如潜在问题、废弃的 API 使用等。
   * 日志会以黄色显示（如果启用了颜色）。
   *
   * @param message - 警告消息
   * @param context - 可选的上下文标识
   *
   * @example
   * ```typescript
   * const logger = new ConsoleLogger('CacheService');
   *
   * // 简单警告
   * logger.warn('缓存即将过期');
   *
   * // 带上下文的警告
   * logger.warn('配置项已废弃，请使用新的配置', 'ConfigService');
   *
   * // 警告对象
   * logger.warn({ code: 'DEPRECATED', feature: 'oldMethod' });
   * ```
   */
  warn(message: any, context?: string): void;
  warn(message: any, ...optionalParams: [...any, string?]): void;
  warn(message: any, ...optionalParams: any[]) {
    if (!this.isLevelEnabled('warn')) {
      return;
    }
    const { messages, context } = this.getContextAndMessagesToPrint([
      message,
      ...optionalParams,
    ]);
    this.printMessages(messages, context, 'warn');
  }

  /**
   * 输出 'debug' 级别的日志
   *
   * 用于记录调试信息，通常在开发环境中使用。
   * 日志会以洋红色显示（如果启用了颜色）。
   *
   * @param message - 调试消息
   * @param context - 可选的上下文标识
   *
   * @example
   * ```typescript
   * const logger = new ConsoleLogger('AuthService');
   *
   * // 调试变量值
   * logger.debug(`Token expires at: ${expiresAt}`);
   *
   * // 调试对象
   * logger.debug({ step: 'validation', payload: requestBody });
   *
   * // 条件调试
   * if (process.env.DEBUG) {
   *   logger.debug('详细的调试信息...');
   * }
   * ```
   */
  debug(message: any, context?: string): void;
  debug(message: any, ...optionalParams: [...any, string?]): void;
  debug(message: any, ...optionalParams: any[]) {
    if (!this.isLevelEnabled('debug')) {
      return;
    }
    const { messages, context } = this.getContextAndMessagesToPrint([
      message,
      ...optionalParams,
    ]);
    this.printMessages(messages, context, 'debug');
  }

  /**
   * 输出 'verbose' 级别的日志
   *
   * 用于记录详细的运行信息，比 debug 更详细。
   * 日志会以青色显示（如果启用了颜色）。
   *
   * @param message - 详细消息
   * @param context - 可选的上下文标识
   *
   * @example
   * ```typescript
   * const logger = new ConsoleLogger('RequestHandler');
   *
   * // 记录请求详情
   * logger.verbose(`Processing request: ${JSON.stringify(request)}`);
   *
   * // 记录中间步骤
   * logger.verbose('Step 1: Validating input...');
   * logger.verbose('Step 2: Querying database...');
   * logger.verbose('Step 3: Transforming response...');
   * ```
   */
  verbose(message: any, context?: string): void;
  verbose(message: any, ...optionalParams: [...any, string?]): void;
  verbose(message: any, ...optionalParams: any[]) {
    if (!this.isLevelEnabled('verbose')) {
      return;
    }
    const { messages, context } = this.getContextAndMessagesToPrint([
      message,
      ...optionalParams,
    ]);
    this.printMessages(messages, context, 'verbose');
  }

  /**
   * 输出 'fatal' 级别的日志
   *
   * 用于记录致命错误，通常表示应用程序无法继续运行。
   * 日志会以粗体显示（如果启用了颜色）。
   *
   * @param message - 致命错误消息
   * @param context - 可选的上下文标识
   *
   * @example
   * ```typescript
   * const logger = new ConsoleLogger('Bootstrap');
   *
   * // 记录致命错误
   * logger.fatal('数据库连接失败，应用无法启动');
   *
   * // 在异常处理中使用
   * process.on('uncaughtException', (error) => {
   *   logger.fatal(`未捕获的异常: ${error.message}`);
   *   process.exit(1);
   * });
   * ```
   */
  fatal(message: any, context?: string): void;
  fatal(message: any, ...optionalParams: [...any, string?]): void;
  fatal(message: any, ...optionalParams: any[]) {
    if (!this.isLevelEnabled('fatal')) {
      return;
    }
    const { messages, context } = this.getContextAndMessagesToPrint([
      message,
      ...optionalParams,
    ]);
    this.printMessages(messages, context, 'fatal');
  }

  /**
   * 设置日志级别
   *
   * 动态修改启用的日志级别列表。只有在列表中的级别才会输出日志。
   *
   * @param levels - 要启用的日志级别数组
   *
   * @example
   * ```typescript
   * const logger = new ConsoleLogger('App');
   *
   * // 开发环境：启用所有级别
   * logger.setLogLevels(['log', 'error', 'warn', 'debug', 'verbose', 'fatal']);
   *
   * // 生产环境：只启用错误和警告
   * logger.setLogLevels(['error', 'warn']);
   *
   * // 根据环境动态设置
   * if (process.env.NODE_ENV === 'production') {
   *   logger.setLogLevels(['error', 'warn', 'log']);
   * }
   * ```
   */
  setLogLevels(levels: LogLevel[]) {
    if (!this.options) {
      this.options = {};
    }
    this.options.logLevels = levels;
  }

  /**
   * 设置日志上下文
   *
   * 修改当前日志器的上下文标识，用于区分不同模块或服务的日志。
   *
   * @param context - 新的上下文标识
   *
   * @example
   * ```typescript
   * const logger = new ConsoleLogger('App');
   *
   * // 动态切换上下文
   * logger.setContext('UserModule');
   * logger.log('处理用户请求');
   * // 输出: [Nest] 12345  - ...     LOG [UserModule] 处理用户请求
   *
   * logger.setContext('OrderModule');
   * logger.log('处理订单请求');
   * // 输出: [Nest] 12345  - ...     LOG [OrderModule] 处理订单请求
   * ```
   */
  setContext(context: string) {
    this.context = context;
  }

  /**
   * 重置日志上下文
   *
   * 将上下文恢复为构造函数中设置的初始值。
   *
   * @example
   * ```typescript
   * const logger = new ConsoleLogger('OriginalContext');
   *
   * logger.setContext('TemporaryContext');
   * logger.log('临时上下文的日志');
   *
   * logger.resetContext();
   * logger.log('恢复原始上下文的日志');
   * // 输出: [Nest] 12345  - ...     LOG [OriginalContext] 恢复原始上下文的日志
   * ```
   */
  resetContext() {
    this.context = this.originalContext;
  }

  /**
   * 检查指定日志级别是否启用
   *
   * @param level - 要检查的日志级别
   * @returns 如果该级别启用则返回 true，否则返回 false
   *
   * @example
   * ```typescript
   * const logger = new ConsoleLogger('App', {
   *   logLevels: ['error', 'warn'],
   * });
   *
   * logger.isLevelEnabled('error');  // true
   * logger.isLevelEnabled('debug');  // false
   *
   * // 条件日志（避免不必要的字符串构造）
   * if (logger.isLevelEnabled('debug')) {
   *   logger.debug(computeExpensiveDebugInfo());
   * }
   * ```
   */
  isLevelEnabled(level: LogLevel): boolean {
    const logLevels = this.options?.logLevels;
    return isLogLevelEnabled(level, logLevels);
  }

  /**
   * 获取当前时间的格式化字符串
   *
   * 使用 Intl.DateTimeFormat 格式化当前时间。
   *
   * @returns 格式化的时间字符串，如 "2024/01/15, 10:30:45"
   * @protected
   */
  protected getTimestamp(): string {
    return dateTimeFormatter.format(Date.now());
  }

  /**
   * 打印日志消息
   *
   * 核心的日志输出方法，处理消息格式化和输出。
   * 支持普通文本格式和 JSON 格式。
   *
   * @param messages - 要输出的消息数组
   * @param context - 日志上下文
   * @param logLevel - 日志级别
   * @param writeStreamType - 输出流类型（stdout 或 stderr）
   * @param errorStack - 错误堆栈（仅用于错误日志）
   * @protected
   */
  protected printMessages(
    messages: unknown[],
    context = '',
    logLevel: LogLevel = 'log',
    writeStreamType?: 'stdout' | 'stderr',
    errorStack?: unknown,
  ) {
    messages.forEach(message => {
      // JSON 格式输出
      if (this.options.json) {
        this.printAsJson(message, {
          context,
          logLevel,
          writeStreamType,
          errorStack,
        });
        return;
      }

      // 普通文本格式输出
      const pidMessage = this.formatPid(process.pid);
      const contextMessage = this.formatContext(context);
      const timestampDiff = this.updateAndGetTimestampDiff();
      const formattedLogLevel = logLevel.toUpperCase().padStart(7, ' ');
      const formattedMessage = this.formatMessage(
        logLevel,
        message,
        pidMessage,
        formattedLogLevel,
        contextMessage,
        timestampDiff,
      );

      // 选择输出方式
      if (this.options.forceConsole) {
        if (writeStreamType === 'stderr') {
          console.error(formattedMessage.trim());
        } else {
          console.log(formattedMessage.trim());
        }
      } else {
        process[writeStreamType ?? 'stdout'].write(formattedMessage);
      }
    });
  }

  /**
   * 以 JSON 格式打印日志
   *
   * 将日志消息转换为 JSON 对象并输出，便于日志聚合工具解析。
   *
   * @param message - 要输出的消息
   * @param options - 输出选项，包含上下文、日志级别等
   * @protected
   */
  protected printAsJson(
    message: unknown,
    options: {
      context: string;
      logLevel: LogLevel;
      writeStreamType?: 'stdout' | 'stderr';
      errorStack?: unknown;
    },
  ) {
    const logObject = this.getJsonLogObject(message, options);

    // 根据配置决定使用 JSON.stringify 还是 inspect
    const formattedMessage =
      !this.options.colors && this.inspectOptions.compact === true
        ? JSON.stringify(logObject, this.stringifyReplacer)
        : inspect(logObject, this.inspectOptions);

    // 输出 JSON 日志
    if (this.options.forceConsole) {
      if (options.writeStreamType === 'stderr') {
        console.error(formattedMessage);
      } else {
        console.log(formattedMessage);
      }
    } else {
      process[options.writeStreamType ?? 'stdout'].write(
        `${formattedMessage}\n`,
      );
    }
  }

  /**
   * 构建 JSON 日志对象
   *
   * 创建包含日志级别、进程 ID、时间戳、消息和上下文的结构化对象。
   *
   * @param message - 日志消息
   * @param options - 输出选项
   * @returns JSON 日志对象
   * @protected
   *
   * @example
   * // 返回的对象结构
   * {
   *   level: 'log',
   *   pid: 12345,
   *   timestamp: 1705304400000,
   *   message: '用户登录成功',
   *   context: 'UserService',
   *   stack: '...'  // 仅错误时存在
   * }
   */
  protected getJsonLogObject(
    message: unknown,
    options: {
      context: string;
      logLevel: LogLevel;
      writeStreamType?: 'stdout' | 'stderr';
      errorStack?: unknown;
    },
  ) {
    // 定义 JSON 日志对象的类型
    type JsonLogObject = {
      level: LogLevel;
      pid: number;
      timestamp: number;
      message: unknown;
      context?: string;
      stack?: unknown;
    };

    // 构建基础日志对象
    const logObject: JsonLogObject = {
      level: options.logLevel,
      pid: process.pid,
      timestamp: Date.now(),
      message,
    };

    // 添加可选的上下文
    if (options.context) {
      logObject.context = options.context;
    }

    // 添加可选的错误堆栈
    if (options.errorStack) {
      logObject.stack = options.errorStack;
    }
    return logObject;
  }

  /**
   * 格式化进程 ID 消息
   *
   * @param pid - 进程 ID
   * @returns 格式化的 PID 字符串，如 "[Nest] 12345  - "
   * @protected
   */
  protected formatPid(pid: number) {
    return `[${this.options.prefix}] ${pid}  - `;
  }

  /**
   * 格式化上下文消息
   *
   * @param context - 上下文标识
   * @returns 格式化的上下文字符串，如 "[UserService] "
   * @protected
   */
  protected formatContext(context: string): string {
    if (!context) {
      return '';
    }

    context = `[${context}] `;
    // 如果启用颜色，使用黄色显示上下文
    return this.options.colors ? yellow(context) : context;
  }

  /**
   * 格式化完整的日志消息
   *
   * 组合所有日志组件（PID、时间戳、级别、上下文、消息、时间差）为完整的输出字符串。
   *
   * @param logLevel - 日志级别
   * @param message - 日志消息
   * @param pidMessage - 格式化的 PID
   * @param formattedLogLevel - 格式化的日志级别
   * @param contextMessage - 格式化的上下文
   * @param timestampDiff - 时间差字符串
   * @returns 完整的格式化日志字符串
   * @protected
   */
  protected formatMessage(
    logLevel: LogLevel,
    message: unknown,
    pidMessage: string,
    formattedLogLevel: string,
    contextMessage: string,
    timestampDiff: string,
  ) {
    const output = this.stringifyMessage(message, logLevel);
    pidMessage = this.colorize(pidMessage, logLevel);
    formattedLogLevel = this.colorize(formattedLogLevel, logLevel);
    return `${pidMessage}${this.getTimestamp()} ${formattedLogLevel} ${contextMessage}${output}${timestampDiff}\n`;
  }

  /**
   * 将消息转换为字符串
   *
   * 处理不同类型的消息（字符串、对象、数组、函数、类）并转换为可输出的字符串格式。
   *
   * @param message - 要转换的消息
   * @param logLevel - 日志级别（用于着色）
   * @returns 转换后的字符串
   * @protected
   *
   * @example
   * // 字符串消息直接返回
   * stringifyMessage('Hello', 'log') // => 'Hello'
   *
   * // 对象消息带有长度提示
   * stringifyMessage({ a: 1, b: 2 }, 'log') // => 'Object(2) { a: 1, b: 2 }'
   *
   * // 数组消息带有长度提示
   * stringifyMessage([1, 2, 3], 'log') // => 'Array(3) [1, 2, 3]'
   *
   * // 函数会被调用
   * stringifyMessage(() => 'computed', 'log') // => 'computed'
   *
   * // 类会显示类名
   * stringifyMessage(MyClass, 'log') // => 'MyClass'
   */
  protected stringifyMessage(message: unknown, logLevel: LogLevel) {
    // 处理函数类型的消息
    if (isFunction(message)) {
      const messageAsStr = Function.prototype.toString.call(message);
      const isClass = messageAsStr.startsWith('class ');
      if (isClass) {
        // 如果是类，显示类名
        return this.stringifyMessage(message.name, logLevel);
      }
      // 如果是普通函数，调用它并处理返回值
      return this.stringifyMessage(message(), logLevel);
    }

    // 字符串直接着色返回
    if (typeof message === 'string') {
      return this.colorize(message, logLevel);
    }

    // 使用 inspect 处理对象
    const outputText = inspect(message, this.inspectOptions);
    if (isPlainObject(message)) {
      return `Object(${Object.keys(message).length}) ${outputText}`;
    }
    if (Array.isArray(message)) {
      return `Array(${message.length}) ${outputText}`;
    }
    return outputText;
  }

  /**
   * 为消息添加颜色
   *
   * 根据日志级别为消息添加对应的 ANSI 颜色代码。
   *
   * @param message - 要着色的消息
   * @param logLevel - 日志级别
   * @returns 着色后的消息
   * @protected
   */
  protected colorize(message: string, logLevel: LogLevel) {
    // 如果禁用颜色或启用 JSON 模式，不着色
    if (!this.options.colors || this.options.json) {
      return message;
    }
    const color = this.getColorByLogLevel(logLevel);
    return color(message);
  }

  /**
   * 打印错误堆栈
   *
   * 将错误堆栈信息单独输出到 stderr。
   *
   * @param stack - 错误堆栈字符串
   * @protected
   */
  protected printStackTrace(stack: string) {
    // 如果没有堆栈或启用 JSON 模式，跳过
    if (!stack || this.options.json) {
      return;
    }
    if (this.options.forceConsole) {
      console.error(stack);
    } else {
      process.stderr.write(`${stack}\n`);
    }
  }

  /**
   * 更新并获取时间戳差值
   *
   * 计算当前日志与上一条日志之间的时间间隔。
   *
   * @returns 格式化的时间差字符串，如 " +150ms"
   * @protected
   */
  protected updateAndGetTimestampDiff(): string {
    const includeTimestamp =
      ConsoleLogger.lastTimestampAt && this.options?.timestamp;
    const result = includeTimestamp
      ? this.formatTimestampDiff(Date.now() - ConsoleLogger.lastTimestampAt!)
      : '';
    ConsoleLogger.lastTimestampAt = Date.now();
    return result;
  }

  /**
   * 格式化时间戳差值
   *
   * @param timestampDiff - 时间差（毫秒）
   * @returns 格式化的时间差字符串
   * @protected
   */
  protected formatTimestampDiff(timestampDiff: number) {
    const formattedDiff = ` +${timestampDiff}ms`;
    return this.options.colors ? yellow(formattedDiff) : formattedDiff;
  }

  /**
   * 获取 inspect 方法的配置选项
   *
   * 根据日志器的配置选项生成 util.inspect() 所需的参数。
   *
   * @returns InspectOptions 配置对象
   * @protected
   */
  protected getInspectOptions() {
    // 计算 breakLength
    let breakLength = this.options.breakLength;
    if (typeof breakLength === 'undefined') {
      breakLength = this.options.colors
        ? this.options.compact
          ? Infinity
          : undefined
        : this.options.compact === false
          ? undefined
          : Infinity; // 如果未设置 inline 且禁用颜色，默认为 Infinity
    }

    // 构建 inspect 选项
    const inspectOptions: InspectOptions = {
      depth: this.options.depth ?? DEFAULT_DEPTH,
      sorted: this.options.sorted,
      showHidden: this.options.showHidden,
      compact: this.options.compact ?? (this.options.json ? true : false),
      colors: this.options.colors,
      breakLength,
    };

    // 添加可选的数组长度限制
    if (typeof this.options.maxArrayLength !== 'undefined') {
      inspectOptions.maxArrayLength = this.options.maxArrayLength;
    }
    // 添加可选的字符串长度限制
    if (typeof this.options.maxStringLength !== 'undefined') {
      inspectOptions.maxStringLength = this.options.maxStringLength;
    }

    return inspectOptions;
  }

  /**
   * JSON.stringify 的 replacer 函数
   *
   * 处理 JSON.stringify 无法序列化的特殊类型（BigInt、Symbol、Map、Set、Error）。
   *
   * @param key - 属性键
   * @param value - 属性值
   * @returns 转换后的值
   * @protected
   */
  protected stringifyReplacer(key: string, value: unknown) {
    // 模拟 util.inspect 对特殊类型的处理行为
    if (typeof value === 'bigint') {
      return value.toString();
    }
    if (typeof value === 'symbol') {
      return value.toString();
    }

    // 对 Map、Set、Error 使用 inspect 格式化
    if (
      value instanceof Map ||
      value instanceof Set ||
      value instanceof Error
    ) {
      return `${inspect(value, this.inspectOptions)}`;
    }
    return value;
  }

  /**
   * 从参数中提取上下文和消息
   *
   * 解析日志方法的参数，分离出消息内容和上下文标识。
   * 如果最后一个参数是字符串，则将其作为上下文。
   *
   * @param args - 日志方法的参数数组
   * @returns 包含 messages 和 context 的对象
   * @private
   */
  private getContextAndMessagesToPrint(args: unknown[]) {
    // 只有一个或没有参数时，使用实例的默认上下文
    if (args?.length <= 1) {
      return { messages: args, context: this.context };
    }
    // 检查最后一个参数是否为字符串（上下文）
    const lastElement = args[args.length - 1];
    const isContext = isString(lastElement);
    if (!isContext) {
      return { messages: args, context: this.context };
    }
    // 最后一个字符串参数作为上下文
    return {
      context: lastElement,
      messages: args.slice(0, args.length - 1),
    };
  }

  /**
   * 从参数中提取上下文、堆栈和消息
   *
   * 专门用于错误日志，额外解析错误堆栈信息。
   *
   * @param args - 错误日志方法的参数数组
   * @returns 包含 messages、context 和 stack 的对象
   * @private
   */
  private getContextAndStackAndMessagesToPrint(args: unknown[]) {
    // 两个参数时的特殊处理
    if (args.length === 2) {
      return this.isStackFormat(args[1])
        ? {
            messages: [args[0]],
            stack: args[1] as string,
            context: this.context,
          }
        : { ...this.getContextAndMessagesToPrint(args) };
    }

    const { messages, context } = this.getContextAndMessagesToPrint(args);
    if (messages?.length <= 1) {
      return { messages, context };
    }
    // 检查消息的最后一个元素是否为堆栈
    const lastElement = messages[messages.length - 1];
    const isStack = isString(lastElement);
    // 参考: https://github.com/nestjs/nest/issues/11074#issuecomment-1421680060
    if (!isStack && !isUndefined(lastElement)) {
      return { messages, context };
    }
    return {
      stack: lastElement,
      messages: messages.slice(0, messages.length - 1),
      context,
    };
  }

  /**
   * 检查字符串是否为堆栈格式
   *
   * 通过正则表达式匹配典型的 JavaScript 错误堆栈格式。
   *
   * @param stack - 待检查的字符串
   * @returns 如果符合堆栈格式返回 true
   * @private
   *
   * @example
   * // 典型的堆栈格式
   * // Error: Something went wrong
   * //     at MyClass.method (/path/to/file.js:10:15)
   */
  private isStackFormat(stack: unknown) {
    if (!isString(stack) && !isUndefined(stack)) {
      return false;
    }
    // 匹配堆栈格式：消息行 + "at" 开头的堆栈行（包含行号和列号）
    return /^(.)+\n\s+at .+:\d+:\d+/.test(stack!);
  }

  /**
   * 根据日志级别获取对应的颜色函数
   *
   * @param level - 日志级别
   * @returns 颜色函数
   * @private
   *
   * 颜色映射:
   * - debug: 亮洋红色 (magentaBright)
   * - warn: 黄色 (yellow)
   * - error: 红色 (red)
   * - verbose: 亮青色 (cyanBright)
   * - fatal: 粗体 (bold)
   * - log/default: 绿色 (green)
   */
  private getColorByLogLevel(level: LogLevel) {
    switch (level) {
      case 'debug':
        return clc.magentaBright;
      case 'warn':
        return clc.yellow;
      case 'error':
        return clc.red;
      case 'verbose':
        return clc.cyanBright;
      case 'fatal':
        return clc.bold;
      default:
        return clc.green;
    }
  }
}
