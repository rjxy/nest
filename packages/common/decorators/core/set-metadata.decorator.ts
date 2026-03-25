/**
 * @fileoverview SetMetadata 元数据装饰器
 *
 * @SetMetadata() 是 NestJS 中最灵活的装饰器之一。
 * 它允许你在类或方法上附加自定义元数据，然后通过 Reflector 在 Guards、
 * Interceptors、Pipes 或自定义装饰器中读取这些元数据。
 *
 * 核心概念:
 * - 元数据（Metadata）: 关于数据的数据，用于描述类或方法的特征
 * - Reflector: NestJS 提供的工具类，用于读取元数据
 * - 装饰器组合: 可以基于 SetMetadata 创建语义化的自定义装饰器
 *
 * 使用场景:
 * - 基于角色的访问控制（RBAC）
 * - 权限控制
 * - 缓存策略配置
 * - API 文档生成
 * - 自定义业务逻辑标记
 */

/**
 * CustomDecorator 类型
 *
 * SetMetadata 返回的装饰器类型，同时支持方法装饰和类装饰。
 * 额外包含一个 KEY 属性，存储元数据的键名。
 *
 * @template TKey 元数据键的类型，默认为 string
 */
export type CustomDecorator<TKey = string> = MethodDecorator &
  ClassDecorator & {
    KEY: TKey;
  };

/**
 * @SetMetadata() 装饰器工厂
 *
 * 使用指定的 key 将元数据附加到类或方法上。
 * 这些元数据可以在运行时通过 Reflector 类读取。
 *
 * 工作原理:
 * 1. 接收 key 和 value 参数
 * 2. 返回一个装饰器函数
 * 3. 装饰器使用 Reflect.defineMetadata 存储元数据
 * 4. 在 Guard/Interceptor 中使用 Reflector 读取元数据
 *
 * @param metadataKey 元数据的键（字符串或其他类型）
 * @param metadataValue 元数据的值
 * @returns CustomDecorator 自定义装饰器
 *
 * @example
 * ```typescript
 * // 场景1: 实现基于角色的访问控制（RBAC）
 *
 * // 定义角色元数据键
 * export const ROLES_KEY = 'roles';
 *
 * // 创建语义化的 @Roles() 装饰器
 * export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
 *
 * // 在控制器中使用
 * @Controller('users')
 * export class UsersController {
 *   @Get('admin')
 *   @Roles('admin')  // 只有 admin 角色可以访问
 *   getAdminData() {
 *     return { secret: 'admin data' };
 *   }
 *
 *   @Get('profile')
 *   @Roles('user', 'admin')  // user 和 admin 都可以访问
 *   getProfile() {
 *     return { name: 'John' };
 *   }
 * }
 *
 * // 创建守卫读取元数据
 * @Injectable()
 * export class RolesGuard implements CanActivate {
 *   constructor(private reflector: Reflector) {}
 *
 *   canActivate(context: ExecutionContext): boolean {
 *     // 读取方法或类上的 roles 元数据
 *     const requiredRoles = this.reflector.getAllAndOverride<string[]>(
 *       ROLES_KEY,
 *       [context.getHandler(), context.getClass()],
 *     );
 *
 *     if (!requiredRoles) {
 *       return true; // 没有设置角色要求，允许访问
 *     }
 *
 *     const request = context.switchToHttp().getRequest();
 *     const user = request.user;
 *
 *     return requiredRoles.some(role => user.roles?.includes(role));
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 公开路由标记（跳过认证）
 *
 * export const IS_PUBLIC_KEY = 'isPublic';
 * export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
 *
 * // 使用
 * @Controller('auth')
 * export class AuthController {
 *   @Public()  // 标记为公开路由
 *   @Post('login')
 *   login(@Body() loginDto: LoginDto) {
 *     return this.authService.login(loginDto);
 *   }
 * }
 *
 * // 在认证守卫中检查
 * @Injectable()
 * export class JwtAuthGuard extends AuthGuard('jwt') {
 *   constructor(private reflector: Reflector) {
 *     super();
 *   }
 *
 *   canActivate(context: ExecutionContext) {
 *     const isPublic = this.reflector.getAllAndOverride<boolean>(
 *       IS_PUBLIC_KEY,
 *       [context.getHandler(), context.getClass()],
 *     );
 *
 *     if (isPublic) {
 *       return true; // 公开路由，跳过认证
 *     }
 *
 *     return super.canActivate(context);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 缓存配置
 *
 * export const CACHE_KEY = 'cacheKey';
 * export const CACHE_TTL = 'cacheTtl';
 *
 * export const CacheKey = (key: string) => SetMetadata(CACHE_KEY, key);
 * export const CacheTTL = (ttl: number) => SetMetadata(CACHE_TTL, ttl);
 *
 * // 组合装饰器
 * export const Cached = (key: string, ttl: number) =>
 *   applyDecorators(CacheKey(key), CacheTTL(ttl));
 *
 * // 使用
 * @Controller('products')
 * export class ProductsController {
 *   @Get()
 *   @Cached('products-list', 3600)  // 缓存 1 小时
 *   findAll() {
 *     return this.productsService.findAll();
 *   }
 * }
 *
 * // 缓存拦截器
 * @Injectable()
 * export class CacheInterceptor implements NestInterceptor {
 *   constructor(
 *     private reflector: Reflector,
 *     private cacheManager: Cache,
 *   ) {}
 *
 *   async intercept(context: ExecutionContext, next: CallHandler) {
 *     const cacheKey = this.reflector.get<string>(CACHE_KEY, context.getHandler());
 *     const cacheTtl = this.reflector.get<number>(CACHE_TTL, context.getHandler());
 *
 *     if (!cacheKey) {
 *       return next.handle();
 *     }
 *
 *     const cached = await this.cacheManager.get(cacheKey);
 *     if (cached) {
 *       return of(cached);
 *     }
 *
 *     return next.handle().pipe(
 *       tap(response => this.cacheManager.set(cacheKey, response, cacheTtl)),
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 权限控制
 *
 * export const PERMISSIONS_KEY = 'permissions';
 *
 * export enum Permission {
 *   READ = 'read',
 *   WRITE = 'write',
 *   DELETE = 'delete',
 *   ADMIN = 'admin',
 * }
 *
 * export const RequirePermissions = (...permissions: Permission[]) =>
 *   SetMetadata(PERMISSIONS_KEY, permissions);
 *
 * // 使用
 * @Controller('documents')
 * export class DocumentsController {
 *   @Get()
 *   @RequirePermissions(Permission.READ)
 *   findAll() {}
 *
 *   @Post()
 *   @RequirePermissions(Permission.WRITE)
 *   create() {}
 *
 *   @Delete(':id')
 *   @RequirePermissions(Permission.DELETE, Permission.ADMIN)
 *   remove() {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 直接使用 SetMetadata（不创建自定义装饰器）
 *
 * @Controller('items')
 * export class ItemsController {
 *   @Get()
 *   @SetMetadata('roles', ['user'])
 *   @SetMetadata('permissions', ['read'])
 *   findAll() {
 *     return [];
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景6: 在类级别设置元数据
 *
 * @Controller('admin')
 * @SetMetadata('roles', ['admin'])  // 整个控制器都需要 admin 角色
 * export class AdminController {
 *   @Get('dashboard')
 *   getDashboard() {}
 *
 *   @Get('settings')
 *   @SetMetadata('roles', ['superadmin'])  // 覆盖类级别的设置
 *   getSettings() {}
 * }
 * ```
 */
export const SetMetadata = <K = string, V = any>(
  metadataKey: K,
  metadataValue: V,
): CustomDecorator<K> => {
  // 创建装饰器工厂函数
  const decoratorFactory = (target: object, key?: any, descriptor?: any) => {
    // 判断是方法装饰器还是类装饰器
    if (descriptor) {
      // 方法装饰器: 将元数据附加到方法（descriptor.value）上
      Reflect.defineMetadata(metadataKey, metadataValue, descriptor.value);
      return descriptor;
    }

    // 类装饰器: 将元数据附加到类（target）上
    Reflect.defineMetadata(metadataKey, metadataValue, target);
    return target;
  };

  // 将 key 附加到装饰器上，方便后续使用
  // 例如: Roles.KEY === 'roles'
  decoratorFactory.KEY = metadataKey;

  return decoratorFactory;
};
