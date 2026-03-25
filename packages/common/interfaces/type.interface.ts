/**
 * 可实例化类类型接口
 *
 * 该接口用于表示可以通过 `new` 关键字实例化的类类型。这是 NestJS 中最常用的类型接口之一，
 * 广泛用于依赖注入系统、模块配置和各种装饰器中。
 *
 * @typeParam T - 类实例化后的类型，默认为 `any`
 *
 * @remarks
 * `Type<T>` 接口继承自 `Function`，并添加了构造函数签名。这意味着：
 * - 它表示的是一个类（构造函数），而不是类的实例
 * - 该类必须可以通过 `new` 关键字创建实例
 * - 构造函数可以接受任意参数
 *
 * @example
 * ```typescript
 * // 基本用法：定义接受类类型参数的函数
 * function createInstance<T>(cls: Type<T>): T {
 *   return new cls();
 * }
 *
 * @Injectable()
 * class UserService {
 *   getUsers() {
 *     return ['user1', 'user2'];
 *   }
 * }
 *
 * const userService = createInstance(UserService);
 * userService.getUsers();  // ['user1', 'user2']
 * ```
 *
 * @example
 * ```typescript
 * // 在模块配置中使用
 * @Module({
 *   providers: [UserService, OrderService],  // 这里接受 Type<any>[] 类型
 *   controllers: [UserController],  // 这里也接受 Type<any>[] 类型
 * })
 * export class AppModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 在自定义装饰器中使用
 * function UseGuards(...guards: Type<CanActivate>[]): MethodDecorator {
 *   return (target, key, descriptor) => {
 *     Reflect.defineMetadata('guards', guards, descriptor.value);
 *   };
 * }
 *
 * @Controller('users')
 * class UserController {
 *   @UseGuards(AuthGuard, RolesGuard)
 *   @Get()
 *   findAll() {
 *     return [];
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 动态模块配置中使用
 * interface DatabaseModuleOptions {
 *   entities: Type<any>[];  // 实体类列表
 *   repositories?: Type<any>[];  // 仓储类列表
 * }
 *
 * @Module({})
 * class DatabaseModule {
 *   static forRoot(options: DatabaseModuleOptions): DynamicModule {
 *     return {
 *       module: DatabaseModule,
 *       providers: options.entities.map(entity => ({
 *         provide: `${entity.name}Repository`,
 *         useFactory: () => new Repository(entity),
 *       })),
 *     };
 *   }
 * }
 * ```
 *
 * @see Abstract - 用于表示抽象类类型
 * @publicApi
 */
export interface Type<T = any> extends Function {
  /**
   * 构造函数签名
   *
   * 允许通过 `new` 关键字创建类的实例。
   * 构造函数可以接受任意数量和类型的参数。
   *
   * @param args - 传递给构造函数的参数
   * @returns 类型为 T 的类实例
   */
  new (...args: any[]): T;
}
