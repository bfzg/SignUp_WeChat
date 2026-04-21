'use strict';
const db = uniCloud.database();
const dbCmd = db.command;
const registrationsCollection = db.collection('sign-registrations');
const eventsCollection = db.collection('sign-events');
const countersCollection = db.collection('sign-counters');
const scoresCollection = db.collection('sign-scores');
const settingsCollection = db.collection('sign-settings');
const noticeImagesCollection = db.collection('sign-notice-images');

const CryptoJS = require('crypto-js');

// AES 加密密钥（正式环境建议放到 uni-config-center）
const AES_KEY = 'sign_wechat_2026_aes_secret_key!';

exports.main = async (event, context) => {
	const action = event.action;

	try {
		switch (action) {
			case 'submit':
				return await submit(event);
			case 'updateAvatar':
				return await updateAvatar(event);
			case 'checkDuplicate':
				return await checkDuplicate(event);
			case 'getSettings':
				return await getSettings(event);
			case 'listNoticeImages':
				return await listNoticeImages(event);
			case 'getMyRegistrations':
				return await getMyRegistrations(event);
			case 'getTicket':
				return await getTicket(event);
			case 'getMyScores':
				return await getMyScores(event);
			case 'getScoresByTicketNo':
				return await getScoresByTicketNo(event);
			default:
				return { code: 400, message: '未识别的操作类型' };
		}
	} catch (error) {
		console.error('sign-register error:', error);
		return { code: 500, message: '服务器错误', error: error.message };
	}
};

/**
 * 更新报名头像（仅本人）
 */
async function updateAvatar(event) {
	const { openid, ticket_no, avatar_url } = event;
	if (!openid) {
		return { code: 401, message: '未登录' };
	}
	if (!ticket_no) {
		return { code: 400, message: '缺少准考证号' };
	}
	if (!avatar_url || !String(avatar_url).trim()) {
		return { code: 400, message: '缺少头像地址' };
	}

	const res = await registrationsCollection.where({ ticket_no }).get();
	if (res.data.length === 0) {
		return { code: 404, message: '未找到报名记录' };
	}

	const reg = res.data[0];
	if (reg.openid !== openid) {
		return { code: 403, message: '无权限修改该报名信息' };
	}

	await registrationsCollection.doc(reg._id).update({
		avatar_url: String(avatar_url).trim(),
		update_time: Date.now()
	});

	return {
		code: 200,
		message: '头像更新成功',
		data: {
			ticket_no,
			avatar_url: String(avatar_url).trim()
		}
	};
}

/**
 * AES 加密身份证号
 */
function encryptIdCard(idCard) {
	return CryptoJS.AES.encrypt(idCard, AES_KEY).toString();
}

/**
 * AES 解密身份证号
 */
function decryptIdCard(encrypted) {
	const bytes = CryptoJS.AES.decrypt(encrypted, AES_KEY);
	return bytes.toString(CryptoJS.enc.Utf8);
}

/**
 * 身份证号 SHA256 哈希（用于判重，确定性输出）
 */
function hashIdCard(idCard) {
	return CryptoJS.SHA256(idCard.toUpperCase()).toString();
}

/**
 * 身份证号脱敏显示（前3后4）
 */
function maskIdCard(idCard) {
	if (!idCard || idCard.length < 8) return idCard;
	return idCard.substring(0, 3) + '****' + idCard.substring(idCard.length - 4);
}

function normalizeEventList(input) {
	if (Array.isArray(input)) {
		return input.map(item => String(item || '').trim()).filter(Boolean);
	}
	if (typeof input === 'string') {
		return input
			.split(/[、,，;；\s]+/)
			.map(item => item.trim())
			.filter(Boolean);
	}
	return [];
}

function normalizeFeeToFen(feeRaw) {
	const num = Number(feeRaw);
	if (!Number.isFinite(num) || num <= 0) return 0;
	if (Number.isInteger(num)) return num;
	return Math.round(num * 100);
}

/**
 * 校验身份证号格式（18位）
 */
function validateIdCard(idCard) {
	const reg = /^[1-9]\d{5}(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/;
	if (!reg.test(idCard)) return false;
	// 校验码验证
	const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
	const checkCodes = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
	let sum = 0;
	for (let i = 0; i < 17; i++) {
		sum += parseInt(idCard[i]) * weights[i];
	}
	const checkCode = checkCodes[sum % 11];
	return idCard[17].toUpperCase() === checkCode;
}

/**
 * 校验手机号格式
 */
function validatePhone(phone) {
	return /^1[3-9]\d{9}$/.test(phone);
}

/**
 * 生成准考证号：年份(4位) + 项目编号(2位) + 流水号(4位)
 * 例如：2026010001
 */
async function generateTicketNo(eventCode) {
	const year = new Date().getFullYear().toString();
	const counterKey = `ticket_${eventCode}`;

	// 使用原子操作递增计数器
	const counterRes = await countersCollection.where({ key: counterKey }).get();

	let seq;
	if (counterRes.data.length === 0) {
		// 首次创建计数器
		await countersCollection.add({ key: counterKey, seq: 1 });
		seq = 1;
	} else {
		// 原子递增
		await countersCollection.where({ key: counterKey }).update({
			seq: dbCmd.inc(1)
		});
		seq = counterRes.data[0].seq + 1;
	}

	const seqStr = String(seq).padStart(4, '0');
	return `${year}${eventCode}${seqStr}`;
}

/**
 * 提交报名
 */
async function submit(event) {
	const {
		openid,
		name,
		gender,
		clothes_size,
		school,
		phone,
		id_card,
		avatar_url,
		required_event,
		optional_events,
		event_name,
		is_sports_talent,
		personal_promise_signature,
		health_promise_signature,
		personal_guardian_signature,
		health_guardian_signature
	} = event;

	// 参数校验
	if (!openid) {
		return { code: 401, message: '未登录' };
	}
	if (!name || !name.trim()) {
		return { code: 400, message: '请输入姓名' };
	}
	if (!gender || !['male', 'female'].includes(gender)) {
		return { code: 400, message: '请选择性别' };
	}
	if (!school || !school.trim()) {
		return { code: 400, message: '请输入学校' };
	}
	if (!phone || phone.length !== 11 || !validatePhone(phone)) {
		return { code: 400, message: '请输入正确的11位手机号' };
	}
	if (!id_card || id_card.length !== 18) {
		return { code: 400, message: '请输入正确的18位身份证号' };
	}
	if (!required_event) {
		return { code: 400, message: '缺少必考项目' };
	}
	if (!optional_events || optional_events.length < 2) {
		return { code: 400, message: '选考项目最少选择2项' };
	}
	if (!personal_promise_signature || !health_promise_signature) {
		return { code: 400, message: '请先完成承诺书签名' };
	}
	if (!personal_guardian_signature || !health_guardian_signature) {
		return { code: 400, message: '请先完成监护人签名' };
	}

	// 防重复报名：同一身份证号只允许一条报名记录
	const idCardHash = hashIdCard(id_card);
	const dupRes = await registrationsCollection.where({
		id_card_hash: idCardHash
	}).get();
	if (dupRes.data.length > 0) {
		return { code: 409, message: '该身份证号已报名，请勿重复报名', data: dupRes.data[0] };
	}

	// 生成准考证号（使用必考项目编号）
	const requiredCode = gender === 'male' ? '01' : '02';
	const ticketNo = await generateTicketNo(requiredCode);

	// 加密身份证号
	const encryptedIdCard = encryptIdCard(id_card);

	// 构建报考项目名称
	const finalEventName = event_name || required_event;

	// 创建报名记录
	const registration = {
		openid,
		ticket_no: ticketNo,
		name: name.trim(),
		gender,
		clothes_size: String(clothes_size || '').trim(),
		school: school.trim(),
		phone: phone.trim(),
		id_card: encryptedIdCard,
		avatar_url: avatar_url || '',
		id_card_hash: idCardHash,
		required_event: required_event,
		optional_events: optional_events || [],
		event_name: finalEventName,
		is_sports_talent: !!is_sports_talent,
		personal_promise_signature: String(personal_promise_signature || '').trim(),
		health_promise_signature: String(health_promise_signature || '').trim(),
		personal_guardian_signature: String(personal_guardian_signature || '').trim(),
		health_guardian_signature: String(health_guardian_signature || '').trim(),
		payment_status: 'unpaid',
		payment_order_no: '',
		payment_time: null,
		registered_by: 'self',
		admin_id: '',
		create_time: Date.now(),
		update_time: Date.now()
	};

	const addRes = await registrationsCollection.add(registration);

	return {
		code: 200,
		message: '报名成功',
		data: {
			_id: addRes.id,
			ticket_no: ticketNo,
			name: registration.name,
			gender,
			clothes_size: registration.clothes_size,
			school: registration.school,
			phone: registration.phone,
			avatar_url: registration.avatar_url || '',
			id_card_masked: maskIdCard(id_card),
			required_event,
			optional_events: optional_events || [],
			event_name: finalEventName,
			personal_promise_signature,
			health_promise_signature,
			personal_guardian_signature,
			health_guardian_signature,
			payment_status: 'unpaid'
		}
	};
}

/**
 * 检查是否重复报名（同一身份证号只允许一条报名记录）
 */
async function checkDuplicate(event) {
	const { id_card } = event;
	if (!id_card) {
		return { code: 400, message: '参数不完整' };
	}

	const idCardHash = hashIdCard(id_card);
	const res = await registrationsCollection.where({
		id_card_hash: idCardHash
	}).get();

	return {
		code: 200,
		data: {
			isDuplicate: res.data.length > 0,
			registration: res.data.length > 0 ? {
				_id: res.data[0]._id,
				ticket_no: res.data[0].ticket_no,
				event_name: res.data[0].event_name,
				payment_status: res.data[0].payment_status
			} : null
		}
	};
}

/**
 * 获取当前用户所有报名记录
 */
async function getMyRegistrations(event) {
	const { openid } = event;
	if (!openid) {
		return { code: 401, message: '未登录' };
	}

	const res = await registrationsCollection
		.where({ openid })
		.orderBy('create_time', 'desc')
		.get();

	// 查询所有项目费用，构建名称->费用映射
	const eventsCollection = db.collection('sign-events');
	const eventsRes = await eventsCollection.get();
	const eventsMap = {};
	for (const e of (eventsRes.data || [])) {
		eventsMap[e.name] = normalizeFeeToFen(e.fee);
	}

	const list = (res.data || []).map(item => {
		const required = String(item.required_event || '').trim();
		const optional = normalizeEventList(item.optional_events);
		const fromEventName = normalizeEventList(item.event_name);
		const allEventNames = [...new Set([required, ...optional, ...fromEventName].filter(Boolean))];
		const requiredFee = normalizeFeeToFen(eventsMap[required]);
		const fallbackFee = requiredFee > 0 ? requiredFee : 0;
		const fee = allEventNames.reduce((sum, name) => {
			const eventFee = normalizeFeeToFen(eventsMap[name]);
			return sum + (eventFee > 0 ? eventFee : fallbackFee);
		}, 0);
		return {
			_id: item._id,
			ticket_no: item.ticket_no,
			name: item.name,
			gender: item.gender,
			clothes_size: item.clothes_size || '',
			school: item.school,
			phone: item.phone,
			avatar_url: item.avatar_url || '',
			id_card_masked: item.id_card ? maskIdCard(decryptIdCard(item.id_card)) : '',
			required_event: item.required_event || '',
			optional_events: item.optional_events || [],
			event_name: item.event_name,
			payment_status: item.payment_status,
			registered_by: item.registered_by,
			create_time: item.create_time,
			fee
		};
	});

	return {
		code: 200,
		data: list
	};
}

/**
 * 根据准考证号获取准考证信息
 */
async function getTicket(event) {
	const { ticket_no, openid } = event;
	if (!ticket_no) {
		return { code: 400, message: '请提供准考证号' };
	}

	const res = await registrationsCollection.where({ ticket_no }).get();
	if (res.data.length === 0) {
		return { code: 404, message: '未找到该准考证' };
	}

	const item = res.data[0];
	// 非本人只能看到脱敏信息
	const isSelf = openid && item.openid === openid;

	return {
		code: 200,
		data: {
			_id: item._id,
			ticket_no: item.ticket_no,
			name: item.name,
			gender: item.gender,
			clothes_size: item.clothes_size || '',
			school: item.school,
			phone: item.phone || '',
			avatar_url: item.avatar_url || '',
			id_card_masked: item.id_card ? maskIdCard(decryptIdCard(item.id_card)) : '',
			required_event: item.required_event || '',
			optional_events: item.optional_events || [],
			event_name: item.event_name,
			is_sports_talent: !!item.is_sports_talent,
			payment_status: item.payment_status,
			payment_order_no: isSelf ? (item.payment_order_no || '') : '',
			create_time: item.create_time
		}
	};
}

/**
 * 获取前端可用设置（无需登录）
 */
async function getSettings(event) {
	const keys = [
		'event_title',
		'event_location',
		'event_date',
		'personal_promise_text',
		'health_promise_text',
		'personal_promise_image',
		'health_promise_image'
	];
	const res = await settingsCollection.where({
		key: dbCmd.in(keys)
	}).get();

	const map = {};
	for (const item of (res.data || [])) {
		map[item.key] = item.value || '';
	}

	return {
		code: 200,
		data: {
			event_title: map.event_title || '',
			event_location: map.event_location || '',
			event_date: map.event_date || '',
			personal_promise_text: map.personal_promise_text || '',
			health_promise_text: map.health_promise_text || '',
			personal_promise_image: map.personal_promise_image || '',
			health_promise_image: map.health_promise_image || ''
		}
	};
}

/**
 * 获取参赛须知图片
 */
async function listNoticeImages(event) {
	const res = await noticeImagesCollection
		.where({ status: 'active' })
		.orderBy('sort_order', 'asc')
		.get();
	return { code: 200, data: res.data || [] };
}

/**
 * 查询当前用户报名的所有人员成绩
 */
async function getMyScores(event) {
	const { openid } = event;
	if (!openid) {
		return { code: 401, message: '未登录' };
	}

	const regRes = await registrationsCollection
		.where({ openid })
		.orderBy('create_time', 'desc')
		.get();
	if (regRes.data.length === 0) {
		return { code: 200, data: { items: [] } };
	}

	const registrations = regRes.data || [];
	const ticketNos = registrations
		.map(item => String(item.ticket_no || '').trim())
		.filter(Boolean);

	let allScores = [];
	if (ticketNos.length > 0) {
		const scoreRes = await scoresCollection
			.where({ ticket_no: dbCmd.in(ticketNos) })
			.orderBy('event_name', 'asc')
			.get();
		allScores = scoreRes.data || [];
	}

	const scoreMap = {};
	for (const score of allScores) {
		const ticketNo = String(score.ticket_no || '').trim();
		if (!ticketNo) continue;
		if (!scoreMap[ticketNo]) scoreMap[ticketNo] = [];
		scoreMap[ticketNo].push({
			event_name: score.event_name || '',
			score: score.score || '',
			points: score.points || '',
			remark: score.remark || ''
		});
	}

	const items = registrations.map(reg => {
		const ticketNo = String(reg.ticket_no || '').trim();
		const eventScores = (scoreMap[ticketNo] || []).sort((a, b) =>
			String(a.event_name || '').localeCompare(String(b.event_name || ''))
		);
		return {
			_id: reg._id,
			ticket_no: reg.ticket_no,
			name: reg.name || '',
			gender: reg.gender || '',
			phone: reg.phone || '',
			event_name: reg.event_name || '',
			event_scores: eventScores
		};
	});

	return {
		code: 200,
		data: {
			items
		}
	};
}

/**
 * 按准考证号查询成绩（不限制 openid）
 */
async function getScoresByTicketNo(event) {
	const ticketNo = String(event.ticket_no || '').trim();
	if (!ticketNo) {
		return { code: 400, message: '请输入准考证号' };
	}

	const regRes = await registrationsCollection.where({ ticket_no: ticketNo }).get();
	if (!regRes.data || regRes.data.length === 0) {
		return { code: 404, message: '未找到该准考证对应的报名记录' };
	}

	const reg = regRes.data[0];
	const scoreRes = await scoresCollection
		.where({ ticket_no: ticketNo })
		.orderBy('event_name', 'asc')
		.get();

	const eventScores = (scoreRes.data || []).map(score => ({
		event_name: score.event_name || '',
		score: score.score || '',
		points: score.points || '',
		remark: score.remark || ''
	}));

	return {
		code: 200,
		data: {
			item: {
				_id: reg._id,
				ticket_no: reg.ticket_no || ticketNo,
				name: reg.name || '',
				gender: reg.gender || '',
				phone: reg.phone || '',
				event_name: reg.event_name || '',
				event_scores: eventScores
			}
		}
	};
}
