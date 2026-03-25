/**
 * NestJS 内置管道（Pipes）模块
 *
 * 管道是 NestJS 中用于数据转换和验证的核心组件。它们在请求到达路由处理器之前执行，
 * 可以对传入的数据进行转换、验证和清理。
 *
 * 管道的主要用途：
 * 1. 数据转换：将输入数据转换为所需的类型（如字符串转数字）
 * 2. 数据验证：验证输入数据的有效性，无效时抛出异常
 *
 * 使用示例：
 * ```typescript
 * import { ParseIntPipe, ValidationPipe } from '@nestjs/common';
 *
 * // 在参数级别使用管道
 * @Get(':id')
 * findOne(@Param('id', ParseIntPipe) id: number) {
 *   return this.service.findOne(id);
 * }
 *
 * // 全局使用验证管道
 * app.useGlobalPipes(new ValidationPipe());
 * ```
 *
 * @module pipes
 */

export * from './default-value.pipe';
export * from './file';
export * from './parse-array.pipe';
export * from './parse-bool.pipe';
export * from './parse-date.pipe';
export * from './parse-enum.pipe';
export * from './parse-float.pipe';
export * from './parse-int.pipe';
export * from './parse-uuid.pipe';
export * from './validation.pipe';
