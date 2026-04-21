'use strict';
const db = uniCloud.database();
const dbCmd = db.command;
const usersCollection = db.collection('sign-users');
const registrationsCollection = db.collection('sign-registrations');
const eventsCollection = db.collection('sign-events');
const bannersCollection = db.collection('sign-banners');
const eventImagesCollection = db.collection('sign-event-images');
const noticeImagesCollection = db.collection('sign-notice-images');
const settingsCollection = db.collection('sign-settings');
const schoolsCollection = db.collection('sign-schools');
const scoresCollection = db.collection('sign-scores');
const countersCollection = db.collection('sign-counters');

const CryptoJS = require('crypto-js');
const AES_KEY = 'sign_wechat_2026_aes_secret_key!';

function encryptIdCard(idCard) {
	return CryptoJS.AES.encrypt(idCard, AES_KEY).toString();
}

function decryptIdCard(encrypted) {
	try {
		const bytes = CryptoJS.AES.decrypt(encrypted, AES_KEY);
		return bytes.toString(CryptoJS.enc.Utf8);
	} catch (e) {
		return '';
	}
}

function hashIdCard(idCard) {
	return CryptoJS.SHA256(idCard.toUpperCase()).toString();
}

function maskIdCard(idCard) {
	if (!idCard || idCard.length < 8) return idCard;
	return idCard.substring(0, 3) + '****' + idCard.substring(idCard.length - 4);
}

function validateIdCard(idCard) {
	const reg = /^[1-9]\d{5}(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/;
	if (!reg.test(idCard)) return false;
	const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
	const checkCodes = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
	let sum = 0;
	for (let i = 0; i < 17; i++) {
		sum += parseInt(idCard[i]) * weights[i];
	}
	return idCard[17].toUpperCase() === checkCodes[sum % 11];
}

function validatePhone(phone) {
	return /^1[3-9]\d{9}$/.test(phone);
}

function normalizeEventItems(input) {
	if (Array.isArray(input)) {
		return input
			.map(item => String(item || '').trim())
			.filter(Boolean);
	}
	if (!input) return [];
	if (typeof input === 'string') {
		const text = input.trim();
		if (!text) return [];
		if (text[0] === '[' && text[text.length - 1] === ']') {
			try {
				const parsed = JSON.parse(text);
				if (Array.isArray(parsed)) return normalizeEventItems(parsed);
			} catch (e) {
				// ignore and fallback to split
			}
		}
		return text
			.split(/[、,，;；\s]+/)
			.map(item => item.trim())
			.filter(Boolean);
	}
	return [];
}

function extractRegistrationEventItems(item) {
	const merged = [
		...normalizeEventItems(item.required_event),
		...normalizeEventItems(item.optional_events),
		...normalizeEventItems(item.event_name)
	];
	return [...new Set(merged)];
}

function containsEventItem(item, eventItem) {
	const target = String(eventItem || '').trim();
	if (!target) return false;
	const items = extractRegistrationEventItems(item);
	return items.some(name => name === target);
}

/**
 * 管理员鉴权：查库校验 role === 'admin'
 */
async function checkAdminAuth(openid) {
	if (!openid) {
		return { authorized: false, code: 401, message: '未登录' };
	}
	const userRes = await usersCollection.where({ openid }).get();
	if (userRes.data.length === 0) {
		return { authorized: false, code: 404, message: '用户不存在' };
	}
	if (userRes.data[0].role !== 'admin') {
		return { authorized: false, code: 403, message: '无管理员权限' };
	}
	return { authorized: true, user: userRes.data[0] };
}

exports.main = async (event, context) => {
	const action = event.action;
	const openid = event.openid;

	try {
		// 所有管理员接口都需要鉴权
		const auth = await checkAdminAuth(openid);
		if (!auth.authorized) {
			return { code: auth.code, message: auth.message };
		}

		switch (action) {
			// 报名查询
			case 'searchRegistration':
				return await searchRegistration(event);
			case 'getRegistrationDetail':
				return await getRegistrationDetail(event);
			case 'getRegistrationStats':
				return await getRegistrationStats(event);

			// 手动报名
			case 'manualRegister':
				return await manualRegister(event, auth.user);

			// 比赛项目管理
			case 'listEvents':
				return await listEvents(event);
			case 'addEvent':
				return await addEvent(event);
			case 'updateEvent':
				return await updateEvent(event);
			case 'deleteEvent':
				return await deleteEvent(event);

			// 首页图片管理
			case 'listBanners':
				return await listBanners(event);
			case 'addBanner':
				return await addBanner(event);
			case 'updateBanner':
				return await updateBanner(event);
			case 'deleteBanner':
				return await deleteBanner(event);

			// 赛事设置管理
			case 'getSettings':
				return await getSettings(event);
			case 'updateSettings':
				return await updateSettings(event);

			// 赛事信息图片管理
			case 'listEventImages':
				return await listEventImages(event);
			case 'addEventImage':
				return await addEventImage(event);
			case 'updateEventImage':
				return await updateEventImage(event);
			case 'deleteEventImage':
				return await deleteEventImage(event);

			// 参赛须知图片管理
			case 'listNoticeImages':
				return await listNoticeImages(event);
			case 'addNoticeImage':
				return await addNoticeImage(event);
			case 'updateNoticeImage':
				return await updateNoticeImage(event);
			case 'deleteNoticeImage':
				return await deleteNoticeImage(event);
			case 'reorderNoticeImages':
				return await reorderNoticeImages(event);

			// 学校管理
			case 'listSchools':
				return await listSchools(event);
			case 'addSchool':
				return await addSchool(event);
			case 'updateSchool':
				return await updateSchool(event);
			case 'deleteSchool':
				return await deleteSchool(event);

			// 成绩管理
			case 'importScores':
				return await importScores(event);
			case 'clearScores':
				return await clearScores(event);
			case 'listScores':
				return await listScores(event);
			case 'exportStudents':
				return await exportStudents(event);

			default:
				return { code: 400, message: '未识别的操作类型' };
		}
	} catch (error) {
		console.error('sign-admin error:', error);
		return { code: 500, message: '服务器错误', error: error.message };
	}
};

// ==================== 报名查询 ====================

/**
 * 搜索报名记录：支持准考证号、姓名、身份证号、手机号
 */
async function searchRegistration(event) {
	const { keyword, event_item, page = 1, pageSize = 20 } = event;

	if (event_item && String(event_item).trim()) {
		const itemName = String(event_item).trim();
		const rows = await loadRegistrationStatRows();
		const matched = rows
			.filter(item => containsEventItem(item, itemName))
			.sort((a, b) => (b.create_time || 0) - (a.create_time || 0));
		return {
			code: 200,
			data: {
				list: matched.map(item => formatRegistration(item, true)),
				total: matched.length,
				page: 1,
				pageSize
			}
		};
	}

	if (!keyword || !keyword.trim()) {
		// 无关键词，返回全部（分页）
		const countRes = await registrationsCollection.count();
		const total = countRes.total;
		const res = await registrationsCollection
			.orderBy('create_time', 'desc')
			.skip((page - 1) * pageSize)
			.limit(pageSize)
			.get();

		const list = (res.data || []).map(item => formatRegistration(item, true));
		return { code: 200, data: { list, total, page, pageSize } };
	}

	const kw = keyword.trim();

	// 1. 先按准考证号精确匹配
	let res = await registrationsCollection.where({ ticket_no: kw }).get();
	if (res.data.length > 0) {
		return {
			code: 200,
			data: {
				list: res.data.map(item => formatRegistration(item, true)),
				total: res.data.length,
				page: 1,
				pageSize
			}
		};
	}

	// 2. 按姓名模糊匹配
	res = await registrationsCollection.where({
		name: new RegExp(kw, 'i')
	}).orderBy('create_time', 'desc').limit(50).get();

	if (res.data.length > 0) {
		return {
			code: 200,
			data: {
				list: res.data.map(item => formatRegistration(item, true)),
				total: res.data.length,
				page: 1,
				pageSize
			}
		};
	}

	// 3. 按手机号匹配
	res = await registrationsCollection.where({
		phone: new RegExp(kw)
	}).limit(50).get();

	if (res.data.length > 0) {
		return {
			code: 200,
			data: {
				list: res.data.map(item => formatRegistration(item, true)),
				total: res.data.length,
				page: 1,
				pageSize
			}
		};
	}

	// 4. 按身份证号匹配（需要遍历解密，效率较低，仅在其他方式无结果时使用）
	if (kw.length >= 6) {
		const allRes = await registrationsCollection.limit(500).get();
		const matched = (allRes.data || []).filter(item => {
			if (!item.id_card) return false;
			const decrypted = decryptIdCard(item.id_card);
			return decrypted && decrypted.indexOf(kw) > -1;
		});
		if (matched.length > 0) {
			return {
				code: 200,
				data: {
					list: matched.map(item => formatRegistration(item, true)),
					total: matched.length,
					page: 1,
					pageSize
				}
			};
		}
	}

	return { code: 200, data: { list: [], total: 0, page: 1, pageSize } };
}

/**
 * 获取报名详情（管理员可看完整身份证号）
 */
async function getRegistrationDetail(event) {
	const { registration_id } = event;
	if (!registration_id) {
		return { code: 400, message: '缺少报名记录ID' };
	}

	const res = await registrationsCollection.doc(registration_id).get();
	if (res.data.length === 0) {
		return { code: 404, message: '报名记录不存在' };
	}

	return {
		code: 200,
		data: formatRegistration(res.data[0], true)
	};
}

/**
 * 获取报名统计数据
 */
async function getRegistrationStats(event) {
	const statRows = await loadRegistrationStatRows();
	const total = statRows.length;
	const paid = statRows.filter(item => item.payment_status === 'paid').length;
	const adminFree = statRows.filter(item => item.payment_status === 'admin_free').length;
	const unpaid = statRows.filter(item => !item.payment_status || item.payment_status === 'unpaid').length;

	// 各项目报名数（按单项统计，避免组合字符串）
	const eventsRes = await eventsCollection.orderBy('sort_order', 'asc').get();
	const itemCountMap = new Map();
	for (const row of statRows) {
		const items = extractRegistrationEventItems(row);
		for (const name of items) {
			itemCountMap.set(name, (itemCountMap.get(name) || 0) + 1);
		}
	}

	const eventStats = [];
	const coveredEventNames = new Set();
	for (const evt of (eventsRes.data || [])) {
		const count = itemCountMap.get(evt.name) || 0;
		eventStats.push({
			key: evt._id || evt.name,
			event_id: evt._id,
			event_name: evt.name,
			count
		});
		coveredEventNames.add(evt.name);
	}

	// 兜底：把不在赛事配置中的单项也展示出来
	for (const [name, count] of itemCountMap.entries()) {
		if (count <= 0) continue;
		if (coveredEventNames.has(name)) continue;
		eventStats.push({
			key: `name_${name}`,
			event_id: '',
			event_name: name,
			count
		});
	}

	const unpaidList = statRows
		.filter(item => !item.payment_status || item.payment_status === 'unpaid')
		.sort((a, b) => (b.create_time || 0) - (a.create_time || 0))
		.slice(0, 200)
		.map(item => ({
			_id: item._id,
			ticket_no: item.ticket_no || '-',
			name: item.name || '-',
			phone: item.phone || '-',
			school: item.school || '-',
			event_name: item.event_name || '-',
			create_time: item.create_time || null,
			payment_status: item.payment_status || 'unpaid'
		}));

	return {
		code: 200,
		data: {
			total,
			paid,
			unpaid,
			adminFree,
			eventStats,
			unpaidList
		}
	};
}

async function loadRegistrationStatRows() {
	const pageSize = 500;
	let skip = 0;
	const all = [];
	while (true) {
		const res = await registrationsCollection
			.field({
				_id: true,
				ticket_no: true,
				name: true,
				gender: true,
				clothes_size: true,
				phone: true,
				id_card: true,
				school: true,
				required_event: true,
				optional_events: true,
				event_id: true,
				event_name: true,
				payment_status: true,
				payment_order_no: true,
				payment_time: true,
				registered_by: true,
				create_time: true
			})
			.skip(skip)
			.limit(pageSize)
			.get();
		const rows = res.data || [];
		if (rows.length === 0) break;
		all.push(...rows);
		skip += rows.length;
		if (rows.length < pageSize) break;
	}
	return all;
}

/**
 * 格式化报名记录（管理员视角，显示完整身份证号）
 */
function formatRegistration(item, showFullIdCard) {
	let idCardDisplay = '';
	if (item.id_card) {
		const decrypted = decryptIdCard(item.id_card);
		idCardDisplay = showFullIdCard ? decrypted : maskIdCard(decrypted);
	}
	return {
		_id: item._id,
		ticket_no: item.ticket_no,
		name: item.name,
		gender: item.gender,
		clothes_size: item.clothes_size || '',
		school: item.school,
		phone: item.phone,
		id_card: idCardDisplay,
		event_id: item.event_id,
		event_name: item.event_name,
		personal_promise_signature: item.personal_promise_signature || '',
		personal_guardian_signature: item.personal_guardian_signature || '',
		health_promise_signature: item.health_promise_signature || '',
		health_guardian_signature: item.health_guardian_signature || '',
		is_sports_talent: !!item.is_sports_talent,
		payment_status: item.payment_status,
		payment_order_no: item.payment_order_no || '',
		payment_time: item.payment_time,
		registered_by: item.registered_by,
		create_time: item.create_time
	};
}

// ==================== 手动报名 ====================

async function generateTicketNo(eventCode) {
	const year = new Date().getFullYear().toString();
	const counterKey = `ticket_${eventCode}`;
	const counterRes = await countersCollection.where({ key: counterKey }).get();

	let seq;
	if (counterRes.data.length === 0) {
		await countersCollection.add({ key: counterKey, seq: 1 });
		seq = 1;
	} else {
		await countersCollection.where({ key: counterKey }).update({
			seq: dbCmd.inc(1)
		});
		seq = counterRes.data[0].seq + 1;
	}

	const seqStr = String(seq).padStart(4, '0');
	return `${year}${eventCode}${seqStr}`;
}

async function manualRegister(event, adminUser) {
	const { name, gender, clothes_size, school, phone, id_card, required_event, optional_events, event_name, is_sports_talent } = event;

	if (!name || !name.trim()) return { code: 400, message: '请输入姓名' };
	if (!gender || !['male', 'female'].includes(gender)) return { code: 400, message: '请选择性别' };
	if (!school || !school.trim()) return { code: 400, message: '请输入学校' };
	if (!phone || phone.length !== 11 || !validatePhone(phone)) return { code: 400, message: '请输入正确的11位手机号' };
	if (!id_card || id_card.length !== 18) return { code: 400, message: '请输入正确的18位身份证号' };
	if (!required_event) return { code: 400, message: '缺少必考项目' };
	if (!optional_events || optional_events.length < 2) return { code: 400, message: '选考项目最少选择2项' };

	// 防重复报名：同一身份证号只允许一条报名记录
	const idCardHash = hashIdCard(id_card);
	const dupRes = await registrationsCollection.where({ id_card_hash: idCardHash }).get();
	if (dupRes.data.length > 0) {
		return { code: 409, message: '该身份证号已报名，请勿重复报名' };
	}

	// 生成准考证号（使用必考项目编号）
	const requiredCode = gender === 'male' ? '01' : '02';
	const ticketNo = await generateTicketNo(requiredCode);
	const encryptedIdCard = encryptIdCard(id_card);

	const registration = {
		openid: '',
		ticket_no: ticketNo,
		name: name.trim(),
		gender,
		clothes_size: String(clothes_size).trim(),
		school: school.trim(),
		phone: phone.trim(),
		id_card: encryptedIdCard,
		id_card_hash: idCardHash,
		required_event: required_event || '',
		optional_events: optional_events || [],
		event_name: event_name || required_event,
		is_sports_talent: !!is_sports_talent,
		payment_status: 'admin_free',
		payment_order_no: '',
		payment_time: null,
		registered_by: 'admin',
		admin_id: adminUser._id,
		create_time: Date.now(),
		update_time: Date.now()
	};

	const addRes = await registrationsCollection.add(registration);

	return {
		code: 200,
		message: '手动报名成功',
		data: {
			_id: addRes.id,
			ticket_no: ticketNo,
			name: registration.name,
			event_name: registration.event_name,
			payment_status: 'admin_free'
		}
	};
}

// ==================== 比赛项目管理 ====================

async function listEvents(event) {
	const res = await eventsCollection.orderBy('sort_order', 'asc').get();
	return { code: 200, data: res.data || [] };
}

async function addEvent(event) {
	const { name, fee, code: eventCode, sort_order, is_required } = event;
	if (!name || !name.trim()) return { code: 400, message: '请输入项目名称' };

	const newEvent = {
		name: name.trim(),
		fee: parseInt(fee) || 0,
		code: eventCode || '00',
		status: 'active',
		sort_order: parseInt(sort_order) || 0,
		is_required: !!is_required,
		create_time: Date.now()
	};

	const addRes = await eventsCollection.add(newEvent);
	return {
		code: 200,
		message: '添加成功',
		data: { _id: addRes.id, ...newEvent }
	};
}

async function updateEvent(event) {
	const { event_id, name, fee, code: eventCode, status, sort_order } = event;
	if (!event_id) return { code: 400, message: '缺少项目ID' };

	const updateData = { update_time: Date.now() };
	if (name !== undefined) updateData.name = name.trim();
	if (fee !== undefined) updateData.fee = parseInt(fee) || 0;
	if (eventCode !== undefined) updateData.code = eventCode;
	if (status !== undefined) updateData.status = status;
	if (sort_order !== undefined) updateData.sort_order = parseInt(sort_order) || 0;

	await eventsCollection.doc(event_id).update(updateData);
	return { code: 200, message: '更新成功' };
}

async function deleteEvent(event) {
	const { event_id } = event;
	if (!event_id) return { code: 400, message: '缺少项目 ID' };

	// 检查是否为必考项目，必考项目不可删除
	const evtRes = await eventsCollection.doc(event_id).get();
	if (evtRes.data.length > 0 && evtRes.data[0].is_required) {
		return { code: 400, message: '必考项目不可删除' };
	}

	// 检查是否有报名记录
	const regRes = await registrationsCollection.where({ event_id }).count();
	if (regRes.total > 0) {
		return { code: 400, message: `该项目已有 ${regRes.total} 条报名记录，无法删除` };
	}

	await eventsCollection.doc(event_id).remove();
	return { code: 200, message: '删除成功' };
}

// ==================== 首页图片管理 ====================

async function listBanners(event) {
	const { position } = event;
	const where = {};
	if (position) where.position = position;

	const res = await bannersCollection
		.where(where)
		.orderBy('sort_order', 'asc')
		.get();

	return { code: 200, data: res.data || [] };
}

async function addBanner(event) {
	const { image_url, position, sort_order } = event;
	if (!image_url) return { code: 400, message: '请上传图片' };
	if (!position || !['top', 'bottom'].includes(position)) {
		return { code: 400, message: '请选择图片位置（top/bottom）' };
	}

	const newBanner = {
		image_url,
		position,
		sort_order: parseInt(sort_order) || 0,
		status: 'active',
		create_time: Date.now()
	};

	const addRes = await bannersCollection.add(newBanner);
	return {
		code: 200,
		message: '添加成功',
		data: { _id: addRes.id, ...newBanner }
	};
}

async function updateBanner(event) {
	const { banner_id, image_url, position, sort_order, status } = event;
	if (!banner_id) return { code: 400, message: '缺少图片ID' };

	const updateData = { update_time: Date.now() };
	if (image_url !== undefined) updateData.image_url = image_url;
	if (position !== undefined) updateData.position = position;
	if (sort_order !== undefined) updateData.sort_order = parseInt(sort_order) || 0;
	if (status !== undefined) updateData.status = status;

	await bannersCollection.doc(banner_id).update(updateData);
	return { code: 200, message: '更新成功' };
}

async function deleteBanner(event) {
	const { banner_id } = event;
	if (!banner_id) return { code: 400, message: '缺少图片ID' };

	// 获取图片信息，删除云存储文件
	const bannerRes = await bannersCollection.doc(banner_id).get();
	if (bannerRes.data.length > 0 && bannerRes.data[0].image_url) {
		try {
			await uniCloud.deleteFile({ fileList: [bannerRes.data[0].image_url] });
		} catch (e) {
			console.error('删除云存储文件失败:', e);
		}
	}

	await bannersCollection.doc(banner_id).remove();
	return { code: 200, message: '删除成功' };
}

// ==================== 赛事信息图片管理 ====================

async function listEventImages(event) {
	const res = await eventImagesCollection
		.orderBy('sort_order', 'asc')
		.get();
	return { code: 200, data: res.data || [] };
}

async function addEventImage(event) {
	const { image_url, sort_order } = event;
	if (!image_url) return { code: 400, message: '请上传图片' };

	const newImage = {
		image_url,
		sort_order: parseInt(sort_order) || 0,
		status: 'active',
		create_time: Date.now()
	};

	const addRes = await eventImagesCollection.add(newImage);
	return {
		code: 200,
		message: '添加成功',
		data: { _id: addRes.id, ...newImage }
	};
}

async function updateEventImage(event) {
	const { image_id, sort_order, status } = event;
	if (!image_id) return { code: 400, message: '缺少图片ID' };

	const updateData = { update_time: Date.now() };
	if (sort_order !== undefined) updateData.sort_order = parseInt(sort_order) || 0;
	if (status !== undefined) updateData.status = status;

	await eventImagesCollection.doc(image_id).update(updateData);
	return { code: 200, message: '更新成功' };
}

async function deleteEventImage(event) {
	const { image_id } = event;
	if (!image_id) return { code: 400, message: '缺少图片ID' };

	const imgRes = await eventImagesCollection.doc(image_id).get();
	if (imgRes.data.length > 0 && imgRes.data[0].image_url) {
		try {
			await uniCloud.deleteFile({ fileList: [imgRes.data[0].image_url] });
		} catch (e) {
			console.error('删除云存储文件失败:', e);
		}
	}

	await eventImagesCollection.doc(image_id).remove();
	return { code: 200, message: '删除成功' };
}

// ========== 参赛须知图片管理 ==========
async function listNoticeImages() {
	const res = await noticeImagesCollection
		.orderBy('sort_order', 'asc')
		.get();
	return { code: 200, data: res.data || [] };
}

async function addNoticeImage(event) {
	const { image_url, sort_order } = event;
	if (!image_url) return { code: 400, message: '请上传图片' };

	const newImage = {
		image_url,
		sort_order: parseInt(sort_order) || 0,
		status: 'active',
		create_time: Date.now()
	};

	const addRes = await noticeImagesCollection.add(newImage);
	return {
		code: 200,
		message: '添加成功',
		data: { _id: addRes.id, ...newImage }
	};
}

async function updateNoticeImage(event) {
	const { image_id, sort_order, status } = event;
	if (!image_id) return { code: 400, message: '缺少图片ID' };

	const updateData = { update_time: Date.now() };
	if (sort_order !== undefined) updateData.sort_order = parseInt(sort_order) || 0;
	if (status !== undefined) updateData.status = status;

	await noticeImagesCollection.doc(image_id).update(updateData);
	return { code: 200, message: '更新成功' };
}

async function deleteNoticeImage(event) {
	const { image_id } = event;
	if (!image_id) return { code: 400, message: '缺少图片ID' };

	const imgRes = await noticeImagesCollection.doc(image_id).get();
	if (imgRes.data.length > 0 && imgRes.data[0].image_url) {
		try {
			await uniCloud.deleteFile({ fileList: [imgRes.data[0].image_url] });
		} catch (e) {
			console.error('删除云存储文件失败:', e);
		}
	}

	await noticeImagesCollection.doc(image_id).remove();
	return { code: 200, message: '删除成功' };
}

async function reorderNoticeImages(event) {
	const { ordered_ids } = event;
	if (!Array.isArray(ordered_ids)) return { code: 400, message: '参数错误' };

	for (let i = 0; i < ordered_ids.length; i++) {
		const id = ordered_ids[i];
		await noticeImagesCollection.doc(id).update({
			sort_order: i,
			update_time: Date.now()
		});
	}
	return { code: 200, message: '排序更新成功' };
}

// ========== 赛事设置管理 ==========
async function getSettings() {
	const res = await settingsCollection.get();
	const map = {};
	(res.data || []).forEach(item => {
		map[item.key] = { _id: item._id, value: item.value };
	});
	return { code: 200, data: map };
}

async function updateSettings(event) {
	const { settings } = event;
	if (!settings || typeof settings !== 'object') {
		return { code: 400, message: '参数错误' };
	}

	const keys = Object.keys(settings);
	for (const key of keys) {
		const value = settings[key];
		const existing = await settingsCollection.where({ key }).get();
		if (existing.data && existing.data.length > 0) {
			await settingsCollection.doc(existing.data[0]._id).update({ value, updated_at: Date.now() });
		} else {
			await settingsCollection.add({ key, value, created_at: Date.now(), updated_at: Date.now() });
		}
	}
	return { code: 200, message: '保存成功' };
}

// ========== 学校管理 ==========
async function listSchools() {
	const res = await schoolsCollection.orderBy('sort_order', 'asc').orderBy('created_at', 'desc').get();
	return { code: 200, data: res.data || [] };
}

async function addSchool(event) {
	const { name, sort_order } = event;
	if (!name || !name.trim()) {
		return { code: 400, message: '学校名称不能为空' };
	}
	const existing = await schoolsCollection.where({ name: name.trim() }).get();
	if (existing.data && existing.data.length > 0) {
		return { code: 400, message: '该学校已存在' };
	}
	await schoolsCollection.add({
		name: name.trim(),
		sort_order: parseInt(sort_order) || 0,
		status: 'active',
		created_at: Date.now(),
		updated_at: Date.now()
	});
	return { code: 200, message: '添加成功' };
}

async function updateSchool(event) {
	const { school_id, name, sort_order, status } = event;
	if (!school_id) return { code: 400, message: '缺少学校ID' };
	const updateData = { updated_at: Date.now() };
	if (name !== undefined) updateData.name = name.trim();
	if (sort_order !== undefined) updateData.sort_order = parseInt(sort_order) || 0;
	if (status !== undefined) updateData.status = status;
	await schoolsCollection.doc(school_id).update(updateData);
	return { code: 200, message: '更新成功' };
}

async function deleteSchool(event) {
	const { school_id } = event;
	if (!school_id) return { code: 400, message: '缺少学校ID' };
	await schoolsCollection.doc(school_id).remove();
	return { code: 200, message: '删除成功' };
}

// ==================== 成绩管理 ====================

async function importScores(event) {
	const { scores } = event;
	if (!scores || !Array.isArray(scores) || scores.length === 0) {
		return { code: 400, message: '请提供成绩数据' };
	}
	if (scores.length > 5000) {
		return { code: 400, message: '单次导入不能超过5000条，请分批导入' };
	}

	let successCount = 0;
	let failCount = 0;
	const failDetails = [];

	for (let i = 0; i < scores.length; i++) {
		const item = scores[i];
		const {
			ticket_no,
			name,
			event_name,
			score,
			points,
			remark
		} = item;

		if (!ticket_no || !name || !event_name) {
			failCount++;
			failDetails.push({ row: i + 1, ticket_no: ticket_no || '', reason: '缺少必填字段（准考证号/姓名/项目名称）' });
			continue;
		}

		// 校验准考证号是否存在
		const regRes = await registrationsCollection.where({ ticket_no: String(ticket_no) }).get();
		if (regRes.data.length === 0) {
			failCount++;
			failDetails.push({ row: i + 1, ticket_no: String(ticket_no), reason: '准考证号不存在' });
			continue;
		}

		const reg = regRes.data[0];

		// upsert: 按 ticket_no + event_name 唯一
		const existRes = await scoresCollection.where({
			ticket_no: String(ticket_no),
			event_name: String(event_name)
		}).get();

		const scoreData = {
			ticket_no: String(ticket_no),
			name: String(name),
			school: reg.school || '',
			gender: reg.gender || '',
			event_name: String(event_name),
			score: score === undefined || score === null ? '' : String(score),
			points: points === undefined || points === null ? '' : String(points),
			remark: remark ? String(remark) : '',
			updated_at: Date.now()
		};

		if (existRes.data.length > 0) {
			await scoresCollection.doc(existRes.data[0]._id).update(scoreData);
		} else {
			scoreData.created_at = Date.now();
			await scoresCollection.add(scoreData);
		}
		successCount++;
	}

	return {
		code: 200,
		message: `导入完成：成功 ${successCount} 条，失败 ${failCount} 条`,
		data: { successCount, failCount, failDetails }
	};
}

async function clearScores(event) {
	let removed = 0;
	const pageSize = 200;

	while (true) {
		const res = await scoresCollection
			.field({ _id: true })
			.limit(pageSize)
			.get();
		const rows = res.data || [];
		if (rows.length === 0) break;

		await Promise.all(rows.map(item => scoresCollection.doc(item._id).remove()));
		removed += rows.length;

		if (rows.length < pageSize) break;
	}

	return {
		code: 200,
		message: `已清空 ${removed} 条成绩数据`,
		data: { removed }
	};
}

async function listScores(event) {
	const { page = 1, pageSize = 20, keyword } = event;

	let where = { payment_status: dbCmd.in(['paid', 'admin_free']) };
	if (keyword) {
		const reg = new RegExp(keyword, 'i');
		where = dbCmd.and([
			{ payment_status: dbCmd.in(['paid', 'admin_free']) },
			dbCmd.or([
				{ ticket_no: reg },
				{ name: reg }
			])
		]);
	}

	const allRegs = [];
	const regBatchSize = 200;
	let regSkip = 0;
	while (true) {
		const regRes = await registrationsCollection
			.where(where)
			.orderBy('ticket_no', 'asc')
			.skip(regSkip)
			.limit(regBatchSize)
			.get();
		const rows = regRes.data || [];
		if (rows.length === 0) break;
		allRegs.push(...rows);
		regSkip += rows.length;
		if (rows.length < regBatchSize) break;
	}

	const ticketNos = allRegs
		.map(item => String(item.ticket_no || '').trim())
		.filter(Boolean);

	let scoreRows = [];
	if (ticketNos.length > 0) {
		const chunkSize = 100;
		for (let i = 0; i < ticketNos.length; i += chunkSize) {
			const chunk = ticketNos.slice(i, i + chunkSize);
			const scoreRes = await scoresCollection
				.where({ ticket_no: dbCmd.in(chunk) })
				.orderBy('event_name', 'asc')
				.get();
			scoreRows.push(...(scoreRes.data || []));
		}
	}

	const scoreMap = new Map();
	for (const row of scoreRows) {
		const ticketNo = String(row.ticket_no || '').trim();
		if (!ticketNo) continue;
		if (!scoreMap.has(ticketNo)) scoreMap.set(ticketNo, []);
		scoreMap.get(ticketNo).push({
			event_name: String(row.event_name || '').trim(),
			score: row.score || '',
			points: row.points || ''
		});
	}

	const regsWithScore = allRegs.filter((reg) => {
		const ticketNo = String(reg.ticket_no || '').trim();
		return !!ticketNo && scoreMap.has(ticketNo);
	});

	const total = regsWithScore.length;
	if (total === 0) {
		return {
			code: 200,
			data: {
				list: [],
				total,
				page,
				pageSize
			}
		};
	}

	const start = (page - 1) * pageSize;
	const end = start + pageSize;
	const pageRegs = regsWithScore.slice(start, end);

	const list = pageRegs.map(reg => {
		const ticketNo = String(reg.ticket_no || '').trim();
		const regEvents = extractRegistrationEventItems(reg).slice(0, 3);
		const studentScores = scoreMap.get(ticketNo) || [];
		const scoreByEvent = new Map();
		for (const score of studentScores) {
			if (!score.event_name) continue;
			if (!scoreByEvent.has(score.event_name)) scoreByEvent.set(score.event_name, score);
		}

		const used = new Set();
		const eventSlots = [];
		for (let i = 0; i < 3; i++) {
			const eventName = regEvents[i] || '';
			const matched = eventName ? scoreByEvent.get(eventName) : null;
			if (matched && matched.event_name) used.add(matched.event_name);
			eventSlots.push({
				event_name: eventName,
				score: matched ? matched.score : '',
				points: matched ? matched.points : ''
			});
		}

		if (eventSlots.every(slot => !slot.event_name)) {
			const fallback = studentScores.slice(0, 3);
			for (let i = 0; i < fallback.length; i++) {
				eventSlots[i] = {
					event_name: fallback[i].event_name || '',
					score: fallback[i].score || '',
					points: fallback[i].points || ''
				};
			}
		} else {
			const remain = studentScores.filter(s => s.event_name && !used.has(s.event_name));
			for (let i = 0; i < eventSlots.length && remain.length > 0; i++) {
				if (eventSlots[i].event_name) continue;
				const extra = remain.shift();
				eventSlots[i] = {
					event_name: extra.event_name || '',
					score: extra.score || '',
					points: extra.points || ''
				};
			}
		}

		const genderText = reg.gender === 'male' ? '男' : (reg.gender === 'female' ? '女' : '');
		return {
			_id: reg._id,
			ticket_no: reg.ticket_no || '',
			name: reg.name || '',
			school: reg.school || '',
			gender: reg.gender || '',
			gender_text: genderText,
			phone: reg.phone || '',
			is_sports_talent: !!reg.is_sports_talent,
			event_slots: eventSlots
		};
	});

	return {
		code: 200,
		data: {
			list,
			total,
			page,
			pageSize
		}
	};
}

async function exportStudents(event) {
	// 获取所有已缴费的报名记录（paid + admin_free）
	const allRegs = [];
	const regPageSize = 100;
	const regCountRes = await registrationsCollection.where({
		payment_status: dbCmd.in(['paid', 'admin_free'])
	}).count();
	const regTotal = regCountRes.total;
	if (regTotal === 0) {
		return { code: 200, message: '暂无已缴费学生', data: { csv: '', total: 0 } };
	}
	const regPages = Math.ceil(regTotal / regPageSize);
	for (let i = 0; i < regPages; i++) {
		const res = await registrationsCollection
			.where({ payment_status: dbCmd.in(['paid', 'admin_free']) })
			.orderBy('ticket_no', 'asc')
			.skip(i * regPageSize)
			.limit(regPageSize)
			.get();
		allRegs.push(...res.data);
	}

	// 获取所有成绩
	const allScores = [];
	const scoreCountRes = await scoresCollection.count();
	const scoreTotal = scoreCountRes.total;
	if (scoreTotal > 0) {
		const scorePages = Math.ceil(scoreTotal / 100);
		for (let i = 0; i < scorePages; i++) {
			const res = await scoresCollection
				.skip(i * 100)
				.limit(100)
				.get();
			allScores.push(...res.data);
		}
	}

	// 构建成绩索引：ticket_no -> [{ event_name, score, points }]
	const scoreMap = {};
	for (const s of allScores) {
		const ticketNo = String(s.ticket_no || '').trim();
		if (!ticketNo) continue;
		if (!scoreMap[ticketNo]) scoreMap[ticketNo] = [];
		scoreMap[ticketNo].push({
			event_name: String(s.event_name || '').trim(),
			score: s.score || '',
			points: s.points || ''
		});
	}

	// 固定三个项目模板（项目 + 成绩 + 分数）
	const headers = [
		'准考证号',
		'姓名',
		'学校',
		'性别',
		'手机号',
		'体育特长生',
		'一类项目',
		'成绩',
		'分数',
		'二类项目',
		'成绩',
		'分数',
		'三类项目',
		'成绩',
		'分数'
	];
	const rows = allRegs.map(reg => {
		const gender = reg.gender === 'male' ? '男' : (reg.gender === 'female' ? '女' : '');
		const ticketNo = String(reg.ticket_no || '').trim();
		const studentScores = scoreMap[ticketNo] || [];
		const regEvents = extractRegistrationEventItems(reg).slice(0, 3);

		const scoreByEvent = new Map();
		for (const item of studentScores) {
			if (!item.event_name) continue;
			if (!scoreByEvent.has(item.event_name)) scoreByEvent.set(item.event_name, item);
		}

		const slots = [0, 1, 2].map((idx) => {
			const eventName = regEvents[idx] || '';
			const matched = eventName ? scoreByEvent.get(eventName) : null;
			return {
				event_name: eventName,
				score: matched ? matched.score : '',
				points: matched ? matched.points : ''
			};
		});

		if (slots.every(slot => !slot.event_name)) {
			for (let i = 0; i < Math.min(3, studentScores.length); i++) {
				slots[i] = {
					event_name: studentScores[i].event_name || '',
					score: studentScores[i].score || '',
					points: studentScores[i].points || ''
				};
			}
		}

		return [
			reg.ticket_no || '',
			reg.name || '',
			reg.school || '',
			gender,
			reg.phone || '',
			reg.is_sports_talent ? '是' : '否',
			slots[0].event_name || '',
			slots[0].score || '',
			slots[0].points || '',
			slots[1].event_name || '',
			slots[1].score || '',
			slots[1].points || '',
			slots[2].event_name || '',
			slots[2].score || '',
			slots[2].points || ''
		];
	});

	return { code: 200, data: { headers, rows, total: allRegs.length } };
}
