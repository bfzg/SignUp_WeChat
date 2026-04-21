'use strict';
const db = uniCloud.database();
const usersCollection = db.collection('sign-users');
const createConfig = require('uni-config-center');
const uniConfig = createConfig({ pluginId: 'sign-system' });

function getWechatConfig() {
	const config = uniConfig.config() || {};
	const wechat = config.wechat || {};
	return {
		appid: String(wechat.appid || '').trim(),
		secret: String(wechat.secret || '').trim()
	};
}

exports.main = async (event, context) => {
	const action = event.action;

	try {
		switch (action) {
			case 'login':
				return await login(event, context);
			case 'getInfo':
				return await getInfo(event, context);
			case 'checkAdmin':
				return await checkAdmin(event, context);
			default:
				return { code: 400, message: '未识别的操作类型' };
		}
	} catch (error) {
		console.error('sign-user error:', error);
		return { code: 500, message: '服务器错误', error: error.message };
	}
};

/**
 * 通过 wx.login() 的 code 换取 openid 和 session_key
 */
async function code2Session(code) {
	const { appid, secret } = getWechatConfig();
	if (!appid || !secret) {
		throw new Error('未配置微信登录参数');
	}
	const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${appid}&secret=${secret}&js_code=${code}&grant_type=authorization_code`;
	const res = await uniCloud.httpclient.request(url, {
		method: 'GET',
		dataType: 'json'
	});
	if (res.data && res.data.openid) {
		return res.data;
	}
	console.error('code2Session failed:', res.data);
	throw new Error('微信登录失败: ' + (res.data.errmsg || '未知错误'));
}

/**
 * 登录：仅需 wx.login code，自动注册
 */
async function login(event, context) {
	const { code } = event;
	if (!code) {
		return { code: 401, message: '缺少登录 code' };
	}

	// 用 code 换取 openid
	const wxRes = await code2Session(code);
	const openid = wxRes.openid;

	// 查找或创建用户
	const userRes = await usersCollection.where({ openid }).get();

	if (userRes.data.length > 0) {
		const user = userRes.data[0];
		await usersCollection.doc(user._id).update({ update_time: Date.now() });
		return {
			code: 200,
			message: '登录成功',
			data: {
				_id: user._id,
				openid: user.openid,
				role: user.role
			}
		};
	}

	// 新用户自动注册
	const newUser = {
		openid,
		role: 'user',
		create_time: Date.now()
	};

	const addRes = await usersCollection.add(newUser);

	return {
		code: 200,
		message: '注册成功',
		data: {
			_id: addRes.id,
			openid,
			role: 'user'
		}
	};
}

async function getInfo(event, context) {
	const { openid } = event;
	if (!openid) {
		return { code: 401, message: '未登录' };
	}

	const userRes = await usersCollection.where({ openid }).get();
	if (userRes.data.length === 0) {
		return { code: 404, message: '用户不存在' };
	}

	const user = userRes.data[0];
	return {
		code: 200,
		data: {
			_id: user._id,
			openid: user.openid,
			role: user.role
		}
	};
}

async function checkAdmin(event, context) {
	const { openid } = event;
	if (!openid) {
		return { code: 401, message: '未登录' };
	}

	const userRes = await usersCollection.where({ openid }).get();
	if (userRes.data.length === 0) {
		return { code: 404, message: '用户不存在' };
	}

	return {
		code: 200,
		data: {
			isAdmin: userRes.data[0].role === 'admin'
		}
	};
}
