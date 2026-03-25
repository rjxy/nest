/**
 * @fileoverview NestJS 管道模块入口文件
 * @module @nestjs/core/pipes
 *
 * 管道(Pipe)是 NestJS 中用于数据转换和验证的核心组件。
 * 管道在控制器处理请求之前对输入数据进行处理，主要用于：
 *
 * 1. 数据转换：将输入数据转换为所需的格式（如字符串转数字）
 * 2. 数据验证：验证输入数据是否符合预期格式，不符合则抛出异常
 *
 * @example 基本使用示例
 * ```typescript
 * import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
 *
 * @Controller('users')
 * export class UsersController {
 *   // 使用内置管道将字符串参数转换为数字
 *   @Get(':id')
 *   findOne(@Param('id', ParseIntPipe) id: number) {
 *     return `用户ID: ${id}`;
 *   }
 * }
 * ```
 *
 * @example 自定义管道示例
 * ```typescript
 * import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
 *
 * @Injectable()
 * export class TrimPipe implements PipeTransform<string> {
 *   transform(value: string): string {
 *     if (typeof value !== 'string') {
 *       throw new BadRequestException('值必须是字符串');
 *     }
 *     return value.trim();
 *   }
 * }
 * ```
 *
 * @example 全局管道配置
 * ```typescript
 * import { ValidationPipe } from '@nestjs/common';
 * import { NestFactory } from '@nestjs/core';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *   // 全局启用验证管道
 *   app.useGlobalPipes(new ValidationPipe({
 *     whitelist: true,        // 自动移除非白名单属性
 *     forbidNonWhitelisted: true,  // 存在非白名单属性时抛出错误
 *     transform: true,        // 自动转换类型
 *   }));
 *   await app.listen(3000);
 * }
 * ```
 */

/** 导出参数令牌工厂，用于将路由参数枚举转换为字符串标识 */
export * from './params-token-factory';

/** 导出管道消费者，负责执行管道链并处理数据转换 */
export * from './pipes-consumer';

/** 导出管道上下文创建器，负责在特定上下文中创建和管理管道实例 */
export * from './pipes-context-creator';
