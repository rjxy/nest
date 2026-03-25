/**
 * 控制器相关接口模块
 *
 * 此模块导出与 NestJS 控制器相关的所有接口定义：
 * - ControllerMetadata: 控制器元数据接口，定义控制器的配置信息
 * - Controller: 控制器类型定义，表示控制器的基本类型
 *
 * @module controllers
 *
 * @example
 * ```typescript
 * import { Controller, ControllerMetadata } from '@nestjs/common';
 *
 * // 使用控制器装饰器
 * @Controller('users')
 * export class UsersController {
 *   // ...
 * }
 *
 * // 控制器元数据可用于自定义装饰器或运行时反射
 * function getControllerPath(controller: any): string {
 *   const metadata: ControllerMetadata = Reflect.getMetadata('path', controller);
 *   return metadata?.path ?? '';
 * }
 * ```
 */
export * from './controller-metadata.interface';
export * from './controller.interface';
