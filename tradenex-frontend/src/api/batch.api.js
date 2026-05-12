import api from './axios';

export const getProductBatchesApi  = (productId)          => api.get(`/batches/product/${productId}`);
export const createBatchApi        = (data)                => api.post('/batches', data);
export const findSimilarBatchesApi = (batchId, params)     => api.get(`/batches/similar/${batchId}`, { params });
export const getReorderPlanApi     = (projectName)         => api.get('/batches/reorder-plan', { params: { projectName } });
export const registerProjectApi    = (data)                => api.post('/batches/register-project', data);
export const getMyProjectsApi      = ()                    => api.get('/batches/my-projects');
export const getReorderFromOrderApi    = (orderId)        => api.get(`/batches/reorder-from-order/${orderId}`);