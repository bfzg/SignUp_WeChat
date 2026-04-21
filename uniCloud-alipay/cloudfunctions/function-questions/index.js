'use strict';
const {
	addTopic,
	addTopics
} = require('./add.js');
const {
	deleteByPaperId,
	deleteTopic
} = require('./delete.js');
const {
	updateTopic
} = require('./update.js');
const {
	getTopic,
	listTopics
} = require('./get.js');

exports.main = async (event, context) => {
	console.log('>> raw event:', event);

	// 解析 HTTP 请求 body（POST 请求）或 query（GET 请求）
	let body = {};
	try {
		if (typeof event.body === 'string') {
			body = JSON.parse(event.body || '{}');
		} else {
			body = event.body || {};
		}
	} catch (e) {
		console.error('body parse error:', e);
		body = {};
	}

	const query = event.queryStringParameters || {};

	// 支持从 body 或 query 获取参数
	const action = body.action || query.action;
	const paperId = body.paperId || query.paperId;
	const data = body.data || query.data;
	try {
		switch (action) {
			case 'add':
				return await addTopic(data);
			case 'addTopics':
				return await addTopics(data);
			case 'delete':
				return await deleteTopic(paperId);
			case 'deletePaper':
				return await deleteByPaperId(paperId);
			case 'update':
				return await updateTopic(paperId, data);
			case 'get':
				return await getTopic(paperId);
			case 'list':
				return await listTopics(paperId);
			default:
				return {
					code: 400, message: '未识别的操作类型'
				};
		}
	} catch (error) {
		return {
			code: 500,
			message: error.message
		};
	}
};