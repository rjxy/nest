/**
 * @fileoverview applyDecorators 装饰器组合工具
 *
 * applyDecorators 是 NestJS 提供的一个工具函数，用于将多个装饰器组合成一个。
 * 这对于创建封装了多个装饰器的自定义装饰器非常有用。
 *
 * 核心概念:
 * - 装饰器组合（Decorator Composition）: 将多个装饰器合并为一个
 * - 装饰器工厂（Decorator Factory）: 返回装饰器的函数
 * - 代码复用: 避免在多处重复使用相同的装饰器组合
 *
 * 使用场景:
 * - 创建包含多个功能的自定义装饰器
 * - 封装常用的装饰器组合（如认证 + 角色 + Swagger 文档）
 * - 减少样板代码，提高可维护性
 *
 * @example
 * ```typescript
 * // 场景1: 创建带有认证和角色检查的装饰器
 *
 * import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
 * import { AuthGuard } from './guards/auth.guard';
 * import { RolesGuard } from './guards/roles.guard';
 *
 * export function Auth(...roles: string[]) {
 *   return applyDecorators(
 *     SetMetadata('roles', roles),
 *     UseGuards(AuthGuard, RolesGuard),
 *   );
 * }
 *
 * // 使用
 * @Controller('users')
 * export class UsersController {
 *   @Get('admin')
 *   @Auth('admin')  // 相当于同时应用了 SetMetadata 和 UseGuards
 *   getAdminData() {
 *     return { secret: 'admin only' };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 组合 Swagger 文档装饰器
 *
 * import { applyDecorators } from '@nestjs/common';
 * import {
 *   ApiBearerAuth,
 *   ApiOperation,
 *   ApiResponse,
 *   ApiTags,
 * } from '@nestjs/swagger';
 *
 * export function ApiEndpoint(summary: string) {
 *   return applyDecorators(
 *     ApiBearerAuth(),
 *     ApiOperation({ summary }),
 *     ApiResponse({ status: 200, description: '成功' }),
 *     ApiResponse({ status: 401, description: '未授权' }),
 *     ApiResponse({ status: 403, description: '禁止访问' }),
 *   );
 * }
 *
 * // 使用
 * @Controller('products')
 * @ApiTags('products')
 * export class ProductsController {
 *   @Get()
 *   @ApiEndpoint('获取所有产品')
 *   findAll() {
 *     return [];
 *   }
 *
 *   @Post()
 *   @ApiEndpoint('创建新产品')
 *   create() {
 *     return {};
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 创建带缓存的公开 API 装饰器
 *
 * import { applyDecorators } from '@nestjs/common';
 * import { CacheKey, CacheTTL } from '@nestjs/cache-manager';
 *
 * export function PublicCachedApi(cacheKey: string, ttlSeconds: number) {
 *   return applyDecorators(
 *     SetMetadata('isPublic', true),
 *     CacheKey(cacheKey),
 *     CacheTTL(ttlSeconds),
 *   );
 * }
 *
 * // 使用
 * @Controller('public')
 * export class PublicController {
 *   @Get('stats')
 *   @PublicCachedApi('public-stats', 60)  // 公开 + 缓存 60 秒
 *   getStats() {
 *     return { visits: 1000 };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 组合多种守卫和拦截器
 *
 * export function SecureEndpoint() {
 *   return applyDecorators(
 *     UseGuards(JwtAuthGuard, RolesGuard, ThrottlerGuard),
 *     UseInterceptors(LoggingInterceptor, TransformInterceptor),
 *     SetMetadata('isProtected', true),
 *   );
 * }
 *
 * // 使用 - 大大减少重复代码
 * @Controller('secure')
 * @SecureEndpoint()  // 整个控制器都应用这些装饰器
 * export class SecureController {
 *   @Get()
 *   getData() {}
 *
 *   @Post()
 *   createData() {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 创建带参数验证的装饰器
 *
 * export function ValidatedEndpoint(dtoClass: Type<any>) {
 *   return applyDecorators(
 *     UsePipes(new ValidationPipe({ transform: true })),
 *     SetMetadata('dtoClass', dtoClass),
 *   );
 * }
 *
 * // 使用
 * @Controller('users')
 * export class UsersController {
 *   @Post()
 *   @ValidatedEndpoint(CreateUserDto)
 *   create(@Body() createUserDto: CreateUserDto) {
 *     return this.usersService.create(createUserDto);
 *   }
 * }
 * ```
 */

/**
 * applyDecorators 装饰器组合函数
 *
 * 返回一个新的装饰器，该装饰器会依次应用所有传入的装饰器。
 * 这个函数是创建可复用、语义化装饰器的核心工具。
 *
 * 工作原理:
 * 1. 接收一个装饰器数组
 * 2. 返回一个新的装饰器函数
 * 3. 新装饰器在被调用时，遍历并应用所有原始装饰器
 * 4. 根据目标类型（类/方法/属性）选择正确的调用方式
 *
 * @param decorators 一个或多个装饰器（如 @UseGuards(), @SetMetadata() 等）
 * @returns 组合后的装饰器，可以同时用作类装饰器、方法装饰器或属性装饰器
 *
 * @publicApi
 */
export function applyDecorators(
  ...decorators: Array<ClassDecorator | MethodDecorator | PropertyDecorator>
) {
  return <TFunction extends Function, Y>(
    target: TFunction | object,
    propertyKey?: string | symbol,
    descriptor?: TypedPropertyDescriptor<Y>,
  ) => {
    // 遍历所有传入的装饰器
    for (const decorator of decorators) {
      // 检查是类装饰器还是方法/属性装饰器
      if (target instanceof Function && !descriptor) {
        // 类装饰器模式: target 是构造函数，没有 descriptor
        // 直接将类作为参数调用装饰器
        (decorator as ClassDecorator)(target);
        continue;
      }

      // 方法/属性装饰器模式: 有 propertyKey 和 descriptor
      // 将 target、propertyKey、descriptor 作为参数调用装饰器
      (decorator as MethodDecorator | PropertyDecorator)(
        target,
        propertyKey!,
        descriptor!,
      );
    }
  };
}
