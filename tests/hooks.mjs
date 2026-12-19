// для node: импорты без расширения, как в проектах Zepp, дополняются .js
export async function resolve(spec, ctx, next) {
	try {
		return await next(spec, ctx)
	} catch (e) {
		if (/^\.\.?\//.test(spec) && !/\.m?js$/.test(spec)) return next(spec + '.js', ctx)
		throw e
	}
}
