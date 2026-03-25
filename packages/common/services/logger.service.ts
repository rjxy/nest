/**
 * @fileoverview NestJS 日志服务核心模块
 *
 * 本文件定义了 NestJS 框架的日志系统核心组件，包括：
 * - LogLevel 日志级别类型定义
 * - LoggerService 日志服务接口
 * - Logger 日志器类（单例模式实现）
 *
 * ## 设计理念
 *
 * NestJS 的日志系统采用了分层设计：
 * 1. **LoggerService 接口**: 定义日志服务的标准契约
 * 2. **ConsoleLogger 实现**: 提供实际的日志输出功能
 * 3. **Logger 门面类**: 提供静态方法和实例方法的统一访问入口
 *
 * ## Logger vs ConsoleLogger
 *
 * - **Logger**: 门面类（Facade），提供静态方法调用和日志缓冲功能
 * - **ConsoleLogger**: 实际实现类，处理日志格式化和输出
 *
 * ## 使用示例
 *
 * ### 使用 Logger 类的静态方法
 * ```typescript
 * import { Logger } from '@nestjs/common';
 *
 * // 直接使用静态方法
 * Logger.log('应用启动', 'Bootstrap');
 * Logger.error('启动失败', error.stack, 'Bootstrap');
 * ```
 *
 * ### 创建 Logger 实例
 * ```typescript
 * import { Logger } from '@nestjs/common';
 *
 * @Injectable()
 * export class UserService {
 *   private readonly logger = new Logger(UserService.name);
 *
 *   findAll() {
 *     this.logger.log('查询所有用户');
 *     return this.userRepository.find();
 *   }
 * }
 * ```
 *
 * ### 自定义日志器
 * ```typescript
 * import { Logger, LoggerService } from '@nestjs/common';
 *
 * class CustomLogger implements LoggerService {
 *   log(message: any, ...optionalParams: any[]) {
 *     // 自定义日志逻辑
 *   }
 *   error(message: any, ...optionalParams: any[]) { }
 *   warn(message: any, ...optionalParams: any[]) { }
 * }
 *
 * // 全局替换日志器
 * Logger.overrideLogger(new CustomLogger());
 * ```
 *
 * @module @nestjs/common/services
 * @see {@link ConsoleLogger} 控制台日志器实现
 */

import { Injectable, Optional } from '../decorators/core';
import { isObject } from '../utils/shared.utils';
import { ConsoleLogger } from './console-logger.service';
import { isLogLevelEnabled } from './utils';

/**
 * 日志级别常量数组
 *
 * 按详细程度从高到低排列：
 * - verbose: 最详细的日志，用于追踪程序执行流程
 * - debug: 调试信息，用于开发调试
 * - log: 常规信息，用于记录正常操作
 * - warn: 警告信息，表示潜在问题
 * - error: 错误信息，表示操作失败
 * - fatal: 致命错误，表示程序无法继续运行
 *
 * 使用 `as const` 确保数组元素类型为字面量类型，
 * 使用 `satisfies string[]` 保证类型安全性。
 */
export const LOG_LEVELS = [
  'verbose',
  'debug',
  'log',
  'warn',
  'error',
  'fatal',
] as const satisfies string[];

/**
 * 日志级别类型
 *
 * 从 LOG_LEVELS 常量数组推导出的联合类型。
 * 可能的值：'verbose' | 'debug' | 'log' | 'warn' | 'error' | 'fatal'
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * const level: LogLevel = 'debug';
 *
 * // 动态设置日志级别
 * function setLevel(level: LogLevel) {
 *   logger.setLogLevels([level]);
 * }
 * ```
 */
export type LogLevel = (typeof LOG_LEVELS)[number];

/**
 * 日志服务接口
 *
 * 定义了日志服务必须实现的方法。任何自定义日志器都应该实现此接口，
 * 以确保与 NestJS 框架的兼容性。
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * // 实现自定义日志服务
 * import { LoggerService } from '@nestjs/common';
 *
 * export class MyLogger implements LoggerService {
 *   log(message: any, ...optionalParams: any[]) {
 *     console.log(`[INFO] ${message}`, ...optionalParams);
 *   }
 *
 *   error(message: any, ...optionalParams: any[]) {
 *     console.error(`[ERROR] ${message}`, ...optionalParams);
 *   }
 *
 *   warn(message: any, ...optionalParams: any[]) {
 *     console.warn(`[WARN] ${message}`, ...optionalParams);
 *   }
 *
 *   debug(message: any, ...optionalParams: any[]) {
 *     console.debug(`[DEBUG] ${message}`, ...optionalParams);
 *   }
 *
 *   verbose(message: any, ...optionalParams: any[]) {
 *     console.log(`[VERBOSE] ${message}`, ...optionalParams);
 *   }
 *
 *   fatal(message: any, ...optionalParams: any[]) {
 *     console.error(`[FATAL] ${message}`, ...optionalParams);
 *   }
 *
 *   setLogLevels(levels: LogLevel[]) {
 *     this.enabledLevels = levels;
 *   }
 * }
 *
 * // 在应用中使用
 * const app = await NestFactory.create(AppModule, {
 *   logger: new MyLogger(),
 * });
 * ```
 */
export interface LoggerService {
  /**
   * 输出 'log' 级别的日志
   *
   * 用于记录常规信息，如操作成功、状态变化等。
   *
   * @param message - 日志消息
   * @param optionalParams - 可选参数（通常最后一个参数为上下文）
   */
  log(message: any, ...optionalParams: any[]): any;

  /**
   * 输出 'error' 级别的日志
   *
   * 用于记录错误信息，通常包含错误堆栈。
   *
   * @param message - 错误消息
   * @param optionalParams - 可选参数（可包含堆栈和上下文）
   */
  error(message: any, ...optionalParams: any[]): any;

  /**
   * 输出 'warn' 级别的日志
   *
   * 用于记录警告信息，表示潜在问题。
   *
   * @param message - 警告消息
   * @param optionalParams - 可选参数
   */
  warn(message: any, ...optionalParams: any[]): any;

  /**
   * 输出 'debug' 级别的日志（可选实现）
   *
   * 用于记录调试信息，通常在开发环境使用。
   *
   * @param message - 调试消息
   * @param optionalParams - 可选参数
   */
  debug?(message: any, ...optionalParams: any[]): any;

  /**
   * 输出 'verbose' 级别的日志（可选实现）
   *
   * 用于记录详细信息，最详细的日志级别。
   *
   * @param message - 详细消息
   * @param optionalParams - 可选参数
   */
  verbose?(message: any, ...optionalParams: any[]): any;

  /**
   * 输出 'fatal' 级别的日志（可选实现）
   *
   * 用于记录致命错误，表示程序无法继续运行。
   *
   * @param message - 致命错误消息
   * @param optionalParams - 可选参数
   */
  fatal?(message: any, ...optionalParams: any[]): any;

  /**
   * 设置日志级别（可选实现）
   *
   * 动态控制哪些级别的日志会被输出。
   *
   * @param levels - 要启用的日志级别数组
   */
  setLogLevels?(levels: LogLevel[]): any;
}

/**
 * 日志缓冲记录接口
 *
 * 用于在日志器初始化前缓存日志消息。
 * 当调用 Logger.flush() 时，缓存的日志会被输出。
 *
 * @internal
 */
interface LogBufferRecord {
  /**
   * 要执行的日志方法引用
   */
  methodRef: Function;

  /**
   * 传递给日志方法的参数
   */
  arguments: unknown[];
}

/**
 * 默认日志器实例
 *
 * 使用 ConsoleLogger 作为默认实现，在没有自定义日志器时使用。
 */
const DEFAULT_LOGGER = new ConsoleLogger();

/**
 * 日期时间格式化器
 *
 * 用于格式化日志时间戳，遵循系统区域设置。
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
 * NestJS 日志门面类
 *
 * Logger 类是 NestJS 日志系统的主要入口点。它提供了两种使用方式：
 *
 * 1. **静态方法**: 全局日志输出，无需实例化
 * 2. **实例方法**: 带上下文的日志输出，推荐在服务中使用
 *
 * ## 核心特性
 *
 * ### 日志缓冲
 * 在应用启动阶段，日志器可能尚未完全初始化。Logger 类提供了缓冲机制，
 * 可以暂存日志消息，待初始化完成后统一输出。
 *
 * ```typescript
 * // 启用缓冲
 * Logger.attachBuffer();
 *
 * // 这些日志会被缓存
 * Logger.log('初始化中...');
 *
 * // 输出缓存的日志
 * Logger.flush();
 * ```
 *
 * ### 日志器覆盖
 * 支持在运行时替换底层日志器实现：
 *
 * ```typescript
 * // 使用自定义日志器
 * Logger.overrideLogger(new CustomLogger());
 *
 * // 设置日志级别
 * Logger.overrideLogger(['error', 'warn']);
 *
 * // 禁用日志
 * Logger.overrideLogger(false);
 * ```
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * // 在服务中使用
 * import { Injectable, Logger } from '@nestjs/common';
 *
 * @Injectable()
 * export class CatsService {
 *   private readonly logger = new Logger(CatsService.name);
 *
 *   create(cat: Cat) {
 *     this.logger.log(`创建猫咪: ${cat.name}`);
 *     // ...
 *   }
 *
 *   findOne(id: number) {
 *     this.logger.debug(`查找猫咪 ID: ${id}`);
 *     // ...
 *   }
 * }
 * ```
 *
 * @see {@link ConsoleLogger} 默认的控制台日志器实现
 * @see {@link LoggerService} 日志服务接口
 */
@Injectable()
export class Logger implements LoggerService {
  /**
   * 日志缓冲区
   *
   * 存储在缓冲模式下产生的日志消息，待 flush() 调用时输出。
   *
   * @protected
   * @static
   */
  protected static logBuffer = new Array<LogBufferRecord>();

  /**
   * 静态日志器实例引用
   *
   * 所有静态方法使用的底层日志器。可通过 overrideLogger() 替换。
   *
   * @protected
   * @static
   */
  protected static staticInstanceRef?: LoggerService = DEFAULT_LOGGER;

  /**
   * 全局日志级别配置
   *
   * 影响所有 Logger 实例的日志级别过滤。
   *
   * @protected
   * @static
   */
  protected static logLevels?: LogLevel[];

  /**
   * 缓冲模式标志
   *
   * 为 true 时，日志消息会被缓存而不是立即输出。
   *
   * @private
   * @static
   */
  private static isBufferAttached: boolean;

  /**
   * 本地日志器实例引用
   *
   * 每个 Logger 实例可以有自己的底层日志器。
   *
   * @protected
   */
  protected localInstanceRef?: LoggerService;

  /**
   * 缓冲包装装饰器
   *
   * 用于装饰日志方法，实现缓冲功能。
   * 当缓冲模式启用时，日志调用会被缓存到 logBuffer 中。
   *
   * @private
   * @static
   */
  private static WrapBuffer: MethodDecorator = (
    target: object,
    propertyKey: string | symbol,
    descriptor: TypedPropertyDescriptor<any>,
  ) => {
    const originalFn = descriptor.value;
    descriptor.value = function (...args: unknown[]) {
      // 如果处于缓冲模式，将日志调用缓存
      if (Logger.isBufferAttached) {
        Logger.logBuffer.push({
          methodRef: originalFn.bind(this),
          arguments: args,
        });
        return;
      }
      // 否则直接执行
      return originalFn.call(this, ...args);
    };
  };

  /**
   * 创建 Logger 实例
   *
   * @example
   * ```typescript
   * // 无参数
   * const logger = new Logger();
   *
   * // 带上下文
   * const logger = new Logger('UserService');
   *
   * // 带上下文和选项
   * const logger = new Logger('UserService', { timestamp: true });
   * ```
   */
  constructor();
  constructor(context: string);
  constructor(context: string, options?: { timestamp?: boolean });
  constructor(
    @Optional() protected context?: string,
    @Optional() protected options: { timestamp?: boolean } = {},
  ) {}

  /**
   * 获取本地日志器实例
   *
   * 根据全局日志器配置，决定使用哪个日志器实例：
   * - 如果全局使用默认日志器，则创建本地 ConsoleLogger 实例
   * - 如果全局使用自定义日志器，则使用全局实例
   *
   * @returns 日志器服务实例
   */
  get localInstance(): LoggerService {
    // 如果使用默认日志器，创建本地实例
    if (Logger.staticInstanceRef === DEFAULT_LOGGER) {
      return this.registerLocalInstanceRef();
    } else if (Logger.staticInstanceRef instanceof Logger) {
      // 如果全局实例是基础 Logger 类，创建本地实例
      const prototype = Object.getPrototypeOf(Logger.staticInstanceRef);
      if (prototype.constructor === Logger) {
        return this.registerLocalInstanceRef();
      }
    }
    // 使用全局日志器
    return Logger.staticInstanceRef!;
  }

  /**
   * 输出 'error' 级别的日志（实例方法）
   *
   * @param message - 错误消息
   * @param stack - 错误堆栈（可选）
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * const logger = new Logger('UserService');
   *
   * try {
   *   // 业务逻辑
   * } catch (error) {
   *   logger.error('操作失败', error.stack);
   * }
   * ```
   */
  error(message: any, stack?: string, context?: string): void;
  error(message: any, ...optionalParams: [...any, string?, string?]): void;
  @Logger.WrapBuffer
  error(message: any, ...optionalParams: any[]) {
    // 如果有上下文，追加到参数末尾
    optionalParams = this.context
      ? (optionalParams.length ? optionalParams : [undefined]).concat(
          this.context,
        )
      : optionalParams;

    this.localInstance?.error(message, ...optionalParams);
  }

  /**
   * 输出 'log' 级别的日志（实例方法）
   *
   * @param message - 日志消息
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * const logger = new Logger('OrderService');
   * logger.log('订单创建成功');
   * ```
   */
  log(message: any, context?: string): void;
  log(message: any, ...optionalParams: [...any, string?]): void;
  @Logger.WrapBuffer
  log(message: any, ...optionalParams: any[]) {
    optionalParams = this.context
      ? optionalParams.concat(this.context)
      : optionalParams;
    this.localInstance?.log(message, ...optionalParams);
  }

  /**
   * 输出 'warn' 级别的日志（实例方法）
   *
   * @param message - 警告消息
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * const logger = new Logger('CacheService');
   * logger.warn('缓存即将过期');
   * ```
   */
  warn(message: any, context?: string): void;
  warn(message: any, ...optionalParams: [...any, string?]): void;
  @Logger.WrapBuffer
  warn(message: any, ...optionalParams: any[]) {
    optionalParams = this.context
      ? optionalParams.concat(this.context)
      : optionalParams;
    this.localInstance?.warn(message, ...optionalParams);
  }

  /**
   * 输出 'debug' 级别的日志（实例方法）
   *
   * @param message - 调试消息
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * const logger = new Logger('AuthService');
   * logger.debug(`Token 验证结果: ${isValid}`);
   * ```
   */
  debug(message: any, context?: string): void;
  debug(message: any, ...optionalParams: [...any, string?]): void;
  @Logger.WrapBuffer
  debug(message: any, ...optionalParams: any[]) {
    optionalParams = this.context
      ? optionalParams.concat(this.context)
      : optionalParams;
    this.localInstance?.debug?.(message, ...optionalParams);
  }

  /**
   * 输出 'verbose' 级别的日志（实例方法）
   *
   * @param message - 详细消息
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * const logger = new Logger('RequestHandler');
   * logger.verbose(`请求详情: ${JSON.stringify(request)}`);
   * ```
   */
  verbose(message: any, context?: string): void;
  verbose(message: any, ...optionalParams: [...any, string?]): void;
  @Logger.WrapBuffer
  verbose(message: any, ...optionalParams: any[]) {
    optionalParams = this.context
      ? optionalParams.concat(this.context)
      : optionalParams;
    this.localInstance?.verbose?.(message, ...optionalParams);
  }

  /**
   * 输出 'fatal' 级别的日志（实例方法）
   *
   * @param message - 致命错误消息
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * const logger = new Logger('Bootstrap');
   * logger.fatal('数据库连接失败，应用无法启动');
   * process.exit(1);
   * ```
   */
  fatal(message: any, context?: string): void;
  fatal(message: any, ...optionalParams: [...any, string?]): void;
  @Logger.WrapBuffer
  fatal(message: any, ...optionalParams: any[]) {
    optionalParams = this.context
      ? optionalParams.concat(this.context)
      : optionalParams;
    this.localInstance?.fatal?.(message, ...optionalParams);
  }

  /**
   * 输出 'error' 级别的日志（静态方法）
   *
   * @param message - 错误消息
   * @param stackOrContext - 错误堆栈或上下文
   * @param context - 上下文（当第二个参数是堆栈时使用）
   *
   * @example
   * ```typescript
   * Logger.error('启动失败', error.stack, 'Bootstrap');
   * Logger.error('配置错误', 'ConfigService');
   * ```
   */
  static error(message: any, stackOrContext?: string): void;
  static error(message: any, context?: string): void;
  static error(message: any, stack?: string, context?: string): void;
  static error(
    message: any,
    ...optionalParams: [...any, string?, string?]
  ): void;
  @Logger.WrapBuffer
  static error(message: any, ...optionalParams: any[]) {
    this.staticInstanceRef?.error(message, ...optionalParams);
  }

  /**
   * 输出 'log' 级别的日志（静态方法）
   *
   * @param message - 日志消息
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * Logger.log('应用启动中...', 'Bootstrap');
   * Logger.log('监听端口 3000');
   * ```
   */
  static log(message: any, context?: string): void;
  static log(message: any, ...optionalParams: [...any, string?]): void;
  @Logger.WrapBuffer
  static log(message: any, ...optionalParams: any[]) {
    this.staticInstanceRef?.log(message, ...optionalParams);
  }

  /**
   * 输出 'warn' 级别的日志（静态方法）
   *
   * @param message - 警告消息
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * Logger.warn('配置项已废弃', 'ConfigService');
   * ```
   */
  static warn(message: any, context?: string): void;
  static warn(message: any, ...optionalParams: [...any, string?]): void;
  @Logger.WrapBuffer
  static warn(message: any, ...optionalParams: any[]) {
    this.staticInstanceRef?.warn(message, ...optionalParams);
  }

  /**
   * 输出 'debug' 级别的日志（静态方法）
   *
   * 如果配置的日志级别允许，输出调试信息到 stdout。
   *
   * @param message - 调试消息
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * Logger.debug('变量值: ' + value, 'DebugContext');
   * ```
   */
  static debug(message: any, context?: string): void;
  static debug(message: any, ...optionalParams: [...any, string?]): void;
  @Logger.WrapBuffer
  static debug(message: any, ...optionalParams: any[]) {
    this.staticInstanceRef?.debug?.(message, ...optionalParams);
  }

  /**
   * 输出 'verbose' 级别的日志（静态方法）
   *
   * @param message - 详细消息
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * Logger.verbose('详细的处理步骤...', 'ProcessHandler');
   * ```
   */
  static verbose(message: any, context?: string): void;
  static verbose(message: any, ...optionalParams: [...any, string?]): void;
  @Logger.WrapBuffer
  static verbose(message: any, ...optionalParams: any[]) {
    this.staticInstanceRef?.verbose?.(message, ...optionalParams);
  }

  /**
   * 输出 'fatal' 级别的日志（静态方法）
   *
   * @param message - 致命错误消息
   * @param context - 上下文（可选）
   *
   * @example
   * ```typescript
   * Logger.fatal('无法恢复的错误', 'CriticalModule');
   * ```
   */
  static fatal(message: any, context?: string): void;
  static fatal(message: any, ...optionalParams: [...any, string?]): void;
  @Logger.WrapBuffer
  static fatal(message: any, ...optionalParams: any[]) {
    this.staticInstanceRef?.fatal?.(message, ...optionalParams);
  }

  /**
   * 输出缓冲的日志并分离缓冲区
   *
   * 将缓冲区中的所有日志消息输出，并清空缓冲区。
   * 通常在应用初始化完成后调用。
   *
   * @example
   * ```typescript
   * // 应用启动流程
   * Logger.attachBuffer();
   *
   * // 启动过程中的日志会被缓存
   * Logger.log('加载模块...');
   * Logger.log('连接数据库...');
   *
   * // 初始化完成，输出缓存的日志
   * Logger.flush();
   * ```
   */
  static flush() {
    this.isBufferAttached = false;
    this.logBuffer.forEach(item =>
      item.methodRef(...(item.arguments as [string])),
    );
    this.logBuffer = [];
  }

  /**
   * 启用日志缓冲
   *
   * 开启初始化日志缓冲功能。在此模式下，
   * 所有日志消息会被缓存而不是立即输出。
   *
   * @example
   * ```typescript
   * // 在应用启动早期调用
   * Logger.attachBuffer();
   * ```
   */
  static attachBuffer() {
    this.isBufferAttached = true;
  }

  /**
   * 禁用日志缓冲
   *
   * 关闭初始化日志缓冲功能。
   * 注意：这不会输出已缓存的日志，使用 flush() 来输出并禁用。
   *
   * @example
   * ```typescript
   * // 放弃缓存的日志
   * Logger.detachBuffer();
   * ```
   */
  static detachBuffer() {
    this.isBufferAttached = false;
  }

  /**
   * 获取当前时间的格式化字符串
   *
   * @returns 格式化的时间字符串
   *
   * @example
   * ```typescript
   * const timestamp = Logger.getTimestamp();
   * // 输出: "2024/01/15, 10:30:45"
   * ```
   */
  static getTimestamp() {
    return dateTimeFormatter.format(Date.now());
  }

  /**
   * 覆盖全局日志器
   *
   * 替换默认的日志器实现，或设置日志级别。
   *
   * @param logger - 可以是：
   *   - LoggerService 实例：使用自定义日志器
   *   - LogLevel 数组：设置允许的日志级别
   *   - boolean：true 使用默认日志器，false 禁用日志
   *
   * @throws 如果传入的是继承自 Logger 的类实例，会抛出错误
   *
   * @example
   * ```typescript
   * // 使用自定义日志器
   * Logger.overrideLogger(new CustomLogger());
   *
   * // 只允许 error 和 warn 级别
   * Logger.overrideLogger(['error', 'warn']);
   *
   * // 禁用日志
   * Logger.overrideLogger(false);
   * ```
   */
  static overrideLogger(logger: LoggerService | LogLevel[] | boolean) {
    // 如果传入的是日志级别数组
    if (Array.isArray(logger)) {
      Logger.logLevels = logger;
      return this.staticInstanceRef?.setLogLevels?.(logger);
    }
    // 如果传入的是对象（日志器实例）
    if (isObject(logger)) {
      // 检查是否错误地继承了 Logger 类
      if (logger instanceof Logger && logger.constructor !== Logger) {
        const errorMessage = `Using the "extends Logger" instruction is not allowed in Nest v9. Please, use "extends ConsoleLogger" instead.`;
        this.staticInstanceRef?.error(errorMessage);
        throw new Error(errorMessage);
      }
      this.staticInstanceRef = logger as LoggerService;
    } else {
      // false 或其他值，禁用日志
      this.staticInstanceRef = undefined;
    }
  }

  /**
   * 检查指定日志级别是否启用（静态方法）
   *
   * @param level - 要检查的日志级别
   * @returns 如果该级别启用则返回 true
   *
   * @example
   * ```typescript
   * if (Logger.isLevelEnabled('debug')) {
   *   Logger.debug(computeExpensiveDebugInfo());
   * }
   * ```
   */
  static isLevelEnabled(level: LogLevel): boolean {
    const logLevels = Logger.logLevels;
    return isLogLevelEnabled(level, logLevels);
  }

  /**
   * 注册本地日志器实例
   *
   * 创建并缓存一个带有当前上下文和配置的 ConsoleLogger 实例。
   *
   * @returns 本地日志器实例
   * @private
   */
  private registerLocalInstanceRef() {
    // 如果已有本地实例，直接返回
    if (this.localInstanceRef) {
      return this.localInstanceRef;
    }
    // 创建新的 ConsoleLogger 实例
    this.localInstanceRef = new ConsoleLogger(this.context!, {
      timestamp: this.options?.timestamp,
      logLevels: Logger.logLevels,
    });
    return this.localInstanceRef;
  }
}
