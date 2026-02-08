/**
 * Configuration Loader Service
 * 
 * Loads and caches model configuration from JSON files.
 * See specs/03-configuration-schema.md for configuration format.
 */

let configCache = null;

/**
 * Load configuration from JSON file
 * @returns {Promise<Object>} Configuration object
 */
export async function loadConfiguration() {
    if (configCache) {
        return configCache;
    }
    
    try {
        const response = await fetch('./config/models.json');
        
        if (!response.ok) {
            throw new Error(`Failed to load configuration: ${response.status} ${response.statusText}`);
        }
        
        const config = await response.json();
        
        // Validate configuration structure
        validateConfiguration(config);
        
        // Cache the configuration
        configCache = config;
        
        return config;
    } catch (error) {
        console.error('[Config Loader] Error loading configuration:', error);
        throw error;
    }
}

/**
 * Get a specific model configuration by ID
 * @param {string} modelId - Model identifier
 * @returns {Promise<Object>} Model configuration
 */
export async function getModelConfig(modelId) {
    const config = await loadConfiguration();
    
    const model = config.models.find(m => m.id === modelId);
    
    if (!model) {
        throw new Error(`Model not found: ${modelId}`);
    }
    
    return model;
}

/**
 * Alias for getModelConfig (for compatibility with csv-generator.js)
 * @param {string} modelId - Model identifier
 * @returns {Promise<Object>} Model configuration
 */
export async function getConfigById(modelId) {
    return getModelConfig(modelId);
}

/**
 * Get all available models
 * @returns {Promise<Array>} Array of model configurations
 */
export async function getAllModels() {
    const config = await loadConfiguration();
    return config.models;
}

/**
 * Get only active models
 * @returns {Promise<Array>} Array of active model configurations
 */
export async function getActiveModels() {
    const config = await loadConfiguration();
    return config.models.filter(m => m.status === 'active');
}

/**
 * Clear configuration cache (useful for testing)
 */
export function clearCache() {
    configCache = null;
}

/**
 * Validate configuration structure
 * @param {Object} config - Configuration object to validate
 * @throws {Error} If configuration is invalid
 */
function validateConfiguration(config) {
    if (!config || typeof config !== 'object') {
        throw new Error('Configuration must be an object');
    }
    
    if (!Array.isArray(config.models)) {
        throw new Error('Configuration must have a "models" array');
    }
    
    if (config.models.length === 0) {
        throw new Error('Configuration must have at least one model');
    }
    
    // Validate each model
    config.models.forEach((model, index) => {
        validateModel(model, index);
    });
}

/**
 * Validate a single model configuration
 * @param {Object} model - Model configuration
 * @param {number} index - Model index in array
 * @throws {Error} If model is invalid
 */
function validateModel(model, index) {
    const requiredFields = ['id', 'name', 'status', 'opendap', 'time', 'depths', 'variables'];
    
    for (const field of requiredFields) {
        if (!(field in model)) {
            throw new Error(`Model at index ${index} missing required field: ${field}`);
        }
    }
    
    // Validate opendap section
    if (!model.opendap.endpoint) {
        throw new Error(`Model ${model.id} missing opendap.endpoint`);
    }
    
    // Validate time section
    if (!model.time.startDate || !model.time.endDate || !model.time.timeZone || !model.time.units) {
        throw new Error(`Model ${model.id} has incomplete time configuration`);
    }
    
    // Validate depths
    if (!Array.isArray(model.depths.values) || model.depths.values.length === 0) {
        throw new Error(`Model ${model.id} must have at least one depth value`);
    }
    
    // Validate variables
    if (!Array.isArray(model.variables) || model.variables.length === 0) {
        throw new Error(`Model ${model.id} must have at least one variable`);
    }
    
    model.variables.forEach((variable, vIndex) => {
        if (!variable.id || !variable.name) {
            throw new Error(`Variable at index ${vIndex} in model ${model.id} missing id or name`);
        }
    });
}
