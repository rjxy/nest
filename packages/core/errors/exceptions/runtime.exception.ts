/**
 * @module @nestjs/core/errors/exceptions/runtime.exception
 * @description 运行时异常基类 - NestJS 核心运行时异常的基础类
 *
 * RuntimeException 是所有 NestJS 核心运行时异常的父类。
 * 它继承自 JavaScript 原生的 Error 类，并提供了额外的 what() 方法
 * 用于获取错误消息。
 *
 * @remarks
 * 设计说明：
 * - 继承自 Error，保持与 JavaScript 异常处理的兼容性
 * - 提供 what() 方法，类似于 C++ 异常的命名风格
 * - 作为所有核心异常的基类，便于统一异常处理
 *
 * @example 基本用法
 * ```typescript
 * import { RuntimeException } from '@nestjs/core/errors/exceptions';
 *
 * // 直接使用
 * throw new RuntimeException('Something went wrong');
 *
 * // 捕获处理
 * try {
 *   // 可能抛出异常的代码
 * } catch (error) {
 *   if (error instanceof RuntimeException) {
 *     console.log(error.what()); // 获取错误消息
 *   }
 * }
 * ```
 *
 * @example 创建自定义异常
 * ```typescript
 * import { RuntimeException } from '@nestjs/core/errors/exceptions';
 *
 * // 自定义配置异常
 * class ConfigurationException extends RuntimeException {
 *   constructor(configKey: string) {
 *     super(`Configuration error: missing required key "${configKey}"`);
 *   }
 * }
 *
 * // 自定义数据库异常
 * class DatabaseConnectionException extends RuntimeException {
 *   constructor(host: string, port: number) {
 *     super(`Failed to connect to database at ${host}:${port}`);
 *   }
 * }
 *
 * // 使用自定义异常
 * if (!config.apiKey) {
 *   throw new ConfigurationException('API_KEY');
 * }
 * ```
 */

/**
 * 运行时异常类
 *
 * NestJS 核心运行时异常的基类，所有框架内部的运行时异常都应该继承此类。
 *
 * @remarks
 * 特点：
 * - 默认消息为空字符串
 * - 提供 what() 方法返回异常消息
 * - 保持与 Error 类的完全兼容
 *
 * @example 异常层次结构
 * ```typescript
 * // RuntimeException 的子类
 * class CircularDependencyException extends RuntimeException { }
 * class UnknownElementException extends RuntimeException { }
 * class InvalidClassException extends RuntimeException { }
 *
 * // 检查异常类型
 * function handleException(error: Error) {
 *   if (error instanceof RuntimeException) {
 *     // 处理所有 NestJS 运行时异常
 *     console.error('NestJS Runtime Error:', error.what());
 *   }
 * }
 * ```
 *
 * @example 在异常过滤器中使用
 * ```typescript
 * import { Catch, ExceptionFilter, ArgumentsHost } from '@nestjs/common';
 * import { RuntimeException } from '@nestjs/core/errors/exceptions';
 *
 * @Catch(RuntimeException)
 * export class RuntimeExceptionFilter implements ExceptionFilter {
 *   catch(exception: RuntimeException, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse();
 *
 *     response.status(500).json({
 *       statusCode: 500,
 *       message: exception.what(),
 *       type: 'RuntimeException',
 *     });
 *   }
 * }
 * ```
 */
export class RuntimeException extends Error {
  /**
   * 创建运行时异常实例
   *
   * @param message - 异常消息，默认为空字符串
   *
   * @example
   * ```typescript
   * // 无消息
   * const error1 = new RuntimeException();
   * console.log(error1.what()); // ''
   *
   * // 带消息
   * const error2 = new RuntimeException('Database connection failed');
   * console.log(error2.what()); // 'Database connection failed'
   * ```
   */
  constructor(message = ``) {
    super(message);
  }

  /**
   * 获取异常消息
   *
   * 返回创建异常时传入的消息字符串。
   * 方法命名参考了 C++ 标准异常的 what() 方法。
   *
   * @returns 异常消息字符串
   *
   * @example
   * ```typescript
   * const exception = new RuntimeException('Invalid operation');
   *
   * // 使用 what() 方法
   * console.log(exception.what()); // 'Invalid operation'
   *
   * // 等同于 message 属性
   * console.log(exception.message); // 'Invalid operation'
   * ```
   */
  public what() {
    return this.message;
  }
}
