/**
 * @module @nestjs/core/errors/exceptions
 * @description NestJS 核心异常类导出模块
 *
 * 本模块统一导出所有 NestJS 核心运行时异常类。
 * 这些异常主要用于框架内部的依赖注入、模块解析等核心功能。
 *
 * @remarks
 * 异常类层次结构：
 * ```
 * Error (JavaScript 原生)
 *   └── RuntimeException (运行时异常基类)
 *         ├── CircularDependencyException (循环依赖)
 *         ├── UnknownElementException (未知元素)
 *         ├── InvalidClassScopeException (无效类作用域)
 *         ├── InvalidClassException (无效类)
 *         ├── UnknownExportException (未知导出)
 *         ├── UnknownModuleException (未知模块)
 *         └── UndefinedForwardRefException (未定义前向引用)
 * ```
 *
 * @example 导入异常类
 * ```typescript
 * import {
 *   RuntimeException,
 *   CircularDependencyException,
 *   UnknownElementException,
 * } from '@nestjs/core/errors/exceptions';
 *
 * // 自定义异常处理
 * try {
 *   await moduleRef.resolve(SomeProvider);
 * } catch (error) {
 *   if (error instanceof CircularDependencyException) {
 *     console.error('检测到循环依赖，请检查模块配置');
 *   } else if (error instanceof UnknownElementException) {
 *     console.error('未找到请求的提供者');
 *   }
 * }
 * ```
 */

/** 循环依赖异常 - 当检测到模块或提供者之间存在循环引用时抛出 */
export * from './circular-dependency.exception';

/** 运行时异常基类 - 所有 NestJS 核心运行时异常的父类 */
export * from './runtime.exception';

/** 未知元素异常 - 当请求的提供者在当前上下文中不存在时抛出 */
export * from './unknown-element.exception';

/** 无效类作用域异常 - 当使用 get() 方法获取作用域提供者时抛出 */
export * from './invalid-class-scope.exception';

/** 无效类异常 - 当 ModuleRef.create() 接收到不可构造的值时抛出 */
export * from './invalid-class.exception';

/** 未知导出异常 - 当模块导出不属于其提供者或导入的项时抛出 */
export * from './unknown-export.exception';

/** 未知模块异常 - 当请求选择的模块在当前上下文中不存在时抛出 */
export * from './unknown-module.exception';

/** 未定义前向引用异常 - 当模块循环依赖未正确使用 forwardRef 时抛出 */
export * from './undefined-forwardref.exception';
