/**
 * @fileoverview UseGuards 守卫装饰器
 *
 * @UseGuards() 用于将守卫（Guard）绑定到控制器或方法上。
 * 守卫是 NestJS 请求处理管道中的第二环（中间件之后，拦截器之前）。
 *
 * 核心概念:
 * - 守卫（Guard）: 实现 CanActivate 接口的类
 * - 职责: 决定请求是否应该被处理（返回 true/false）
 * - 执行时机: 在所有中间件之后，拦截器和管道之前
 *
 * 常见使用场景:
 * - 身份认证（Authentication）: 验证用户身份
 * - 授权（Authorization）: 检查用户权限
 * - 角色检查（Role Check）: 验证用户角色
 * - API 密钥验证
 * - 请求频率限制
 *
 * 元数据存储:
 * - GUARDS_METADATA: 存储应用于控制器或方法的守卫列表
 */

import { GUARDS_METADATA } from '../../constants';
import { CanActivate } from '../../interfaces';
import { extendArrayMetadata } from '../../utils/extend-metadata.util';
import { isFunction } from '../../utils/shared.utils';
import { validateEach } from '../../utils/validate-each.util';

/**
 * @UseGuards() 装饰器
 *
 * 将守卫绑定到控制器或方法的作用域。
 *
 * 作用域规则:
 * - 控制器级别: 守卫应用于该控制器的所有方法
 * - 方法级别: 守卫仅应用于该特定方法
 * - 全局级别: 使用 app.useGlobalGuards() 应用于所有路由
 *
 * 执行顺序:
 * 全局守卫 -> 控制器守卫 -> 方法守卫
 *
 * @param guards 守卫实例或守卫类（可以是单个或多个）
 * @returns MethodDecorator & ClassDecorator 方法和类装饰器
 *
 * @example
 * ```typescript
 * // 场景1: 基本认证守卫
 *
 * @Injectable()
 * export class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest();
 *     const token = request.headers.authorization;
 *
 *     if (!token) {
 *       throw new UnauthorizedException('缺少认证令牌');
 *     }
 *
 *     // 验证 token
 *     try {
 *       const decoded = this.jwtService.verify(token);
 *       request.user = decoded;
 *       return true;
 *     } catch {
 *       throw new UnauthorizedException('无效的认证令牌');
 *     }
 *   }
 * }
 *
 * // 应用到控制器（所有方法都需要认证）
 * @Controller('users')
 * @UseGuards(AuthGuard)
 * export class UsersController {
 *   @Get()
 *   findAll() {}  // 需要认证
 *
 *   @Get(':id')
 *   findOne() {}  // 需要认证
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 方法级别守卫
 *
 * @Controller('posts')
 * export class PostsController {
 *   @Get()
 *   findAll() {}  // 公开访问
 *
 *   @Post()
 *   @UseGuards(AuthGuard)  // 只有创建需要认证
 *   create() {}
 *
 *   @Delete(':id')
 *   @UseGuards(AuthGuard, AdminGuard)  // 需要认证 + 管理员权限
 *   remove() {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 基于角色的访问控制
 *
 * // roles.decorator.ts
 * export const ROLES_KEY = 'roles';
 * export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
 *
 * // roles.guard.ts
 * @Injectable()
 * export class RolesGuard implements CanActivate {
 *   constructor(private reflector: Reflector) {}
 *
 *   canActivate(context: ExecutionContext): boolean {
 *     const requiredRoles = this.reflector.getAllAndOverride<string[]>(
 *       ROLES_KEY,
 *       [context.getHandler(), context.getClass()],
 *     );
 *
 *     if (!requiredRoles) {
 *       return true;
 *     }
 *
 *     const { user } = context.switchToHttp().getRequest();
 *     return requiredRoles.some(role => user.roles?.includes(role));
 *   }
 * }
 *
 * // 使用
 * @Controller('admin')
 * @UseGuards(AuthGuard, RolesGuard)
 * export class AdminController {
 *   @Get('dashboard')
 *   @Roles('admin', 'moderator')
 *   dashboard() {}
 *
 *   @Delete('users/:id')
 *   @Roles('admin')
 *   deleteUser() {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 异步守卫（数据库查询）
 *
 * @Injectable()
 * export class ResourceOwnerGuard implements CanActivate {
 *   constructor(private readonly resourceService: ResourceService) {}
 *
 *   async canActivate(context: ExecutionContext): Promise<boolean> {
 *     const request = context.switchToHttp().getRequest();
 *     const user = request.user;
 *     const resourceId = request.params.id;
 *
 *     // 异步查询资源所有者
 *     const resource = await this.resourceService.findById(resourceId);
 *
 *     if (!resource) {
 *       throw new NotFoundException('资源不存在');
 *     }
 *
 *     if (resource.ownerId !== user.id) {
 *       throw new ForbiddenException('无权访问此资源');
 *     }
 *
 *     return true;
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 使用 Observable 的守卫
 *
 * @Injectable()
 * export class ThrottlerGuard implements CanActivate {
 *   constructor(private readonly redisService: RedisService) {}
 *
 *   canActivate(context: ExecutionContext): Observable<boolean> {
 *     const request = context.switchToHttp().getRequest();
 *     const ip = request.ip;
 *
 *     return from(this.redisService.get(`throttle:${ip}`)).pipe(
 *       map(count => {
 *         if (count && parseInt(count) > 100) {
 *           throw new HttpException('请求过于频繁', 429);
 *         }
 *         return true;
 *       }),
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景6: 全局守卫注册
 *
 * // main.ts
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 方式1: 直接注册（不能注入依赖）
 *   app.useGlobalGuards(new AuthGuard());
 *
 *   await app.listen(3000);
 * }
 *
 * // 方式2: 通过模块注册（可以注入依赖）
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_GUARD,
 *       useClass: AuthGuard,
 *     },
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 场景7: 使用守卫实例（带参数）
 *
 * function createRolesGuard(roles: string[]) {
 *   @Injectable()
 *   class DynamicRolesGuard implements CanActivate {
 *     canActivate(context: ExecutionContext): boolean {
 *       const { user } = context.switchToHttp().getRequest();
 *       return roles.some(role => user.roles?.includes(role));
 *     }
 *   }
 *   return DynamicRolesGuard;
 * }
 *
 * @Controller('items')
 * export class ItemsController {
 *   @Get()
 *   @UseGuards(createRolesGuard(['user', 'admin']))
 *   findAll() {}
 * }
 * ```
 */
export function UseGuards(
  ...guards: (CanActivate | Function)[]
): MethodDecorator & ClassDecorator {
  return (
    target: any,
    key?: string | symbol,
    descriptor?: TypedPropertyDescriptor<any>,
  ) => {
    // 验证函数: 检查传入的守卫是否有效
    // 有效的守卫必须是函数（类）或具有 canActivate 方法的对象（实例）
    const isGuardValid = <T extends Function | Record<string, any>>(guard: T) =>
      guard && (isFunction(guard) || isFunction(guard.canActivate));

    // 判断是方法装饰器还是类装饰器
    if (descriptor) {
      // === 方法装饰器模式 ===

      // 验证所有传入的守卫
      validateEach(
        target.constructor,
        guards,
        isGuardValid,
        '@UseGuards',
        'guard',
      );

      // 将守卫添加到方法的元数据中（追加模式）
      extendArrayMetadata(GUARDS_METADATA, guards, descriptor.value);
      return descriptor;
    }

    // === 类装饰器模式 ===

    // 验证所有传入的守卫
    validateEach(target, guards, isGuardValid, '@UseGuards', 'guard');

    // 将守卫添加到类的元数据中（追加模式）
    extendArrayMetadata(GUARDS_METADATA, guards, target);
    return target;
  };
}
