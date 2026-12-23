<template>
  <div>
    <div class="data-source-container">
      <div class="data-sources-list" :class="{ collapsed: isListCollapsed }">
        <!-- 空状态提示 -->
        <div v-if="dataSources.length === 0" class="card">
          <div class="empty-state">
            <el-empty description="暂无数据源">
              <div class="empty-actions">
                <el-button type="primary" @click="openAddDialogForNewSteam" size="large">
                  <el-icon :size="20" style="margin-right: 8px;"><Plus /></el-icon>
                  创建第一个数据源
                </el-button>
              </div>
            </el-empty>
          </div>
        </div>

        <!-- 按SteamID分组显示（有数据时） - 每个分组独立的BOX -->
        <template v-else>
          <!-- SteamID分组数据源 -->
          <div v-for="(group, steamID) in groupedDataSources" :key="steamID" class="steam-group-box">
            <div class="card">
              <div class="steam-group-header">
                <div class="steam-group-header-left">
                  <h4 :title="steamID === '未设置' ? '' : `SteamID: ${steamID}`">
                    <el-icon><User /></el-icon>
                    {{ getSteamGroupName(steamID, group) }}
                    <el-tag size="small" type="info" style="margin-left: 10px;">{{ group.length }} 个数据源</el-tag>
                  </h4>
                </div>
                <div class="steam-group-header-right">
                  <el-button
                    v-if="getGroupAutomations(group, steamID).length"
                    size="small"
                    type="danger"
                    plain
                    :loading="automation.stoppingGroup === `steam:${steamID}`"
                    @click="automation.stopGroupTasks(`steam:${steamID}`, getGroupAutomations(group, steamID))"
                  >
                    一键停止自动化
                  </el-button>
                  <div class="add-source-button" @click="openAddDialog(steamID)">
                    <el-icon :size="20"><Plus /></el-icon>
                    <span>添加数据源</span>
                  </div>
                </div>
              </div>
              <div class="grid grid-datasource">
                <!-- 现有数据源卡片 -->
                <div 
                  v-for="source in group" 
                  :key="source.dataID" 
                  class="source-card"
                >
                  <button class="source-gear" title="编辑" @click="editSource(source)">
                    <el-icon :size="16"><Setting /></el-icon>
                  </button>
                  <div class="source-header">
                    <img
                      v-if="getSourceIcon(source.type)"
                      class="source-app-icon"
                      :src="getSourceIcon(source.type)"
                      :alt="getSourceTypeLabel(source.type)"
                    />
                    <div
                      v-else
                      class="source-app-icon source-app-badge"
                      :style="{ background: getSourceBadge(source.type).color }"
                    >{{ getSourceBadge(source.type).text }}</div>
                    <div class="source-info">
                      <h4 :title="getSourceTypeLabel(source.type)">{{ getSourceTypeLabel(source.type) }}</h4>
                      <div class="source-sub">
                        <span class="source-status-dot" :class="{ on: source.enabled }"></span>
                        <span class="source-name" :title="source.dataName">{{ source.dataName }}</span>
                      </div>
                    </div>
                  </div>
                  
                  
                  <div v-if="source.type !== 'perfectworld'" class="source-actions">
                    <el-button
                      type="primary"
                      size="small"
                      class="source-fetch-btn"
                      @click="startCollection(source)"
                      :loading="collectingSourceIds.has(source.dataID)"
                      :disabled="!source.enabled"
                    >
                      {{ collectingSourceIds.has(source.dataID) ? '获取中...' : '获取' }}
                    </el-button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 独立数据源区域 - 置于底部 -->
          <div v-if="independentDataSources.length > 0" class="steam-group-box">
            <div class="card">
              <div class="steam-group-header">
                <div class="steam-group-header-left">
                  <h4>
                    <el-icon><DataAnalysis /></el-icon>
                    独立数据源
                    <el-tag size="small" type="success" style="margin-left: 10px;">{{ independentDataSources.length }} 个数据源</el-tag>
                  </h4>
                </div>
                <div class="steam-group-header-right">
                  <el-button
                    v-if="getGroupAutomations(independentDataSources).length"
                    size="small"
                    type="danger"
                    plain
                    :loading="automation.stoppingGroup === 'independent'"
                    @click="automation.stopGroupTasks('independent', getGroupAutomations(independentDataSources))"
                  >
                    一键停止自动化
                  </el-button>
                  <div class="add-source-button" @click="openAddIndependentDataSource">
                    <el-icon :size="20"><Plus /></el-icon>
                    <span>添加独立数据源</span>
                  </div>
                </div>
              </div>
              <div class="grid grid-datasource">
                <!-- 独立数据源卡片 - 只有右上角齿轮编辑 -->
                <div
                  v-for="source in independentDataSources"
                  :key="source.dataID"
                  class="source-card"
                >
                  <button class="source-gear" title="编辑" @click="editSource(source)">
                    <el-icon :size="16"><Setting /></el-icon>
                  </button>
                  <div class="source-header">
                    <img
                      v-if="getSourceIcon(source.type)"
                      class="source-app-icon"
                      :src="getSourceIcon(source.type)"
                      :alt="getSourceTypeLabel(source.type)"
                    />
                    <div
                      v-else
                      class="source-app-icon source-app-badge"
                      :style="{ background: getSourceBadge(source.type).color }"
                    >{{ getSourceBadge(source.type).text }}</div>
                    <div class="source-info">
                      <h4 :title="getSourceTypeLabel(source.type)">{{ getSourceTypeLabel(source.type) }}</h4>
                      <div class="source-sub">
                        <span class="source-status-dot" :class="{ on: source.enabled }"></span>
                        <span class="source-name" :title="source.dataName">{{ source.dataName }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- 新建SteamID分组区域 -->
      <div class="additional-box">
        <div class="card new-steam-group-card" @click="openAddDialogForNewSteam">
          <el-icon :size="32"><Plus /></el-icon>
          <span>新建SteamID分组</span>
        </div>
        <div class="card new-steam-group-card" @click="openAddIndependentDataSource">
          <el-icon :size="32"><Plus /></el-icon>
          <span>添加独立数据源</span>
        </div>
      </div>

    </div>

    <!-- 编辑数据源对话框 -->
    <el-dialog
      v-model="editDialogVisible"
      title="编辑数据源"
      width="600px"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      @close="handleEditDialogClose"
    >
      <el-form :model="editForm" label-width="120px" ref="editFormRef">
        <el-form-item label="数据源名称" required>
          <el-input 
            v-model="editForm.name" 
            placeholder="请输入数据源名称"
          />
        </el-form-item>
        <el-form-item label="数据源类型">
          <el-select v-model="editForm.type" placeholder="选择数据源类型" style="width: 100%;" disabled>
            <el-option label="Steam市场" value="steam" />
            <el-option label="Steam市场(登录)" value="steam_login" />
            <el-option label="完美世界" value="perfectworld" />
            <el-option label="网易BUFF" value="buff" />
            <el-option label="悠悠有品" value="youpin" />
            <el-option label="CsFloat" value="csfloat" />
            <el-option label="C5 GAME" value="c5game" />
            <el-option label="IGXE" value="igxe" />
            <el-option label="CSQAQ" value="csqaq" />
          </el-select>
        </el-form-item>

        <!-- 悠悠有品特有配置 -->
        <YoupinForm
          v-if="editForm.type === 'youpin'"
          ref="youpinFormRef"
          :form="editForm"
          :is-edit-mode="true"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(editForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleEditSubmit"
        >
          <template v-if="editingSource && automation.hasSourceAutomation(editingSource)" #automation>
            <el-form-item label="自动化" class="edit-automation-item">
              <AutomationList :key="editingSource.dataID" :automation="automation" :items="editingAutomations" />
            </el-form-item>
          </template>
        </YoupinForm>

        <!-- BUFF特有配置 -->
        <BuffForm
          v-else-if="editForm.type === 'buff'"
          ref="buffFormRef"
          :form="editForm"
          :is-edit-mode="true"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(editForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleEditSubmit"
        >
          <template v-if="editingSource && automation.hasSourceAutomation(editingSource)" #automation>
            <el-form-item label="自动化" class="edit-automation-item">
              <AutomationList :key="editingSource.dataID" :automation="automation" :items="editingAutomations" />
            </el-form-item>
          </template>
        </BuffForm>

        <!-- Steam特有配置 -->
        <SteamForm
          v-else-if="editForm.type === 'steam' || editForm.type === 'steam_login'"
          :form="editForm"
          :is-edit-mode="true"
          @update:form="Object.assign(editForm, $event)"
          @token-success="handleEditSubmit"
        >
          <template v-if="editingSource && automation.hasSourceAutomation(editingSource)" #automation>
            <el-form-item label="自动化" class="edit-automation-item">
              <AutomationList :key="editingSource.dataID" :automation="automation" :items="editingAutomations" />
            </el-form-item>
          </template>
        </SteamForm>

        <!-- 完美世界APP特有配置 -->
        <PerfectWorldForm
          v-else-if="editForm.type === 'perfectworld'"
          ref="perfectWorldFormRef"
          :form="editForm"
          :is-edit-mode="true"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(editForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleEditSubmit"
        />

        <!-- CsFloat特有配置 -->
        <CsfloatForm
          v-else-if="editForm.type === 'csfloat'"
          ref="csfloatFormRef"
          :form="editForm"
          :is-edit-mode="true"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(editForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleEditSubmit"
        />

        <!-- C5 GAME特有配置 -->
        <C5GameForm
          v-else-if="editForm.type === 'c5game'"
          ref="c5gameFormRef"
          :form="editForm"
          :is-edit-mode="true"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(editForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleEditSubmit"
        />

        <!-- IGXE特有配置 -->
        <IGXEForm
          v-else-if="editForm.type === 'igxe'"
          ref="igxeFormRef"
          :form="editForm"
          :is-edit-mode="true"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(editForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleEditSubmit"
        >
          <template v-if="editingSource && automation.hasSourceAutomation(editingSource)" #automation>
            <el-form-item label="自动化" class="edit-automation-item">
              <AutomationList :key="editingSource.dataID" :automation="automation" :items="editingAutomations" />
            </el-form-item>
          </template>
        </IGXEForm>

        <!-- CSQAQ特有配置 -->
        <CsqaqForm
          v-else-if="editForm.type === 'csqaq'"
          :form="editForm"
          :is-edit-mode="true"
          @update:form="Object.assign(editForm, $event)"
        >
          <template v-if="editingSource" #automation>
            <el-form-item label="自动化" class="edit-automation-item">
              <AutomationList :key="editingSource.dataID" :automation="automation" :items="editingAutomations" />
            </el-form-item>
          </template>
        </CsqaqForm>

        <!-- SteamDT特有配置 -->
        <SteamdtForm
          v-else-if="editForm.type === 'steamdt'"
          :form="editForm"
          :is-edit-mode="true"
          @update:form="Object.assign(editForm, $event)"
        />

        <!-- 通用配置 -->
        <template v-else>
          <el-form-item label="API地址">
            <el-input v-model="editForm.apiUrl" placeholder="请输入API地址" />
          </el-form-item>
          <el-form-item label="API密钥">
            <el-input 
              v-model="editForm.apiKey" 
              type="textarea"
              :rows="2"
              placeholder="请输入API密钥"
            />
          </el-form-item>
          <el-form-item label="休眠时间(秒)">
            <el-input-number v-model="editForm.sleepTime" :min="1" :max="86400" style="width: 100%;" />
          </el-form-item>
        </template>

        <!-- 自动化配置（原「自动化管理」页面中该数据源的任务） -->

        <el-form-item v-if="['youpin', 'buff', 'steam', 'csfloat', 'c5game', 'csqaq', 'steamdt', 'igxe', 'ecosteam'].includes(editForm.type)" label="数据源状态">
          <el-switch v-model="editForm.enabled" @change="toggleEditSourceStatus" />
        </el-form-item>

      </el-form>
      
      <template #footer>
        <div class="dialog-footer">
          <div class="dialog-footer-left">
            <el-button 
              v-if="editForm.type === 'youpin'" 
              type="warning" 
              @click="openFirstFetchDialog('youpin')"
              :loading="collectingSourceIds.has(editingSourceId)"
              :disabled="!editForm.enabled"
            >
              首次数据获取
            </el-button>
            <el-button 
              v-if="editForm.type === 'buff'" 
              type="warning" 
              @click="openFirstFetchDialog('buff')"
              :loading="collectingSourceIds.has(editingSourceId)"
              :disabled="!editForm.enabled"
            >
              首次数据获取
            </el-button>
            <el-button 
              v-if="editForm.type === 'steam'" 
              type="warning" 
              @click="openFirstFetchDialog('steam')"
              :loading="collectingSourceIds.has(editingSourceId)"
              :disabled="!editForm.enabled"
            >
              首次数据获取
            </el-button>
            <el-button 
              v-if="editForm.type === 'csfloat'" 
              type="warning" 
              @click="openFirstFetchDialog('csfloat')"
              :loading="collectingSourceIds.has(editingSourceId)"
              :disabled="!editForm.enabled"
            >
              首次数据获取
            </el-button>
            <el-button
              v-if="editForm.type === 'c5game'"
              type="warning"
              @click="openFirstFetchDialog('c5game')"
              :loading="collectingSourceIds.has(editingSourceId)"
              :disabled="!editForm.enabled"
            >
              首次数据获取
            </el-button>
            <el-button
              v-if="editForm.type === 'igxe'"
              type="warning"
              @click="openFirstFetchDialog('igxe')"
              :loading="collectingSourceIds.has(editingSourceId)"
              :disabled="!editForm.enabled"
            >
              首次数据获取
            </el-button>
            <el-button 
              type="danger" 
              @click="handleEditDelete"
            >
              删除数据源
            </el-button>
          </div>
          <div class="dialog-footer-right">
            <el-button @click="editDialogVisible = false">取消</el-button>
            <el-button type="primary" @click="handleEditSubmit" :loading="editSubmitting">
              保存更改
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- 添加数据源对话框 -->
    <el-dialog
      v-model="addDialogVisible"
      :title="isIndependentDataSourceMode ? '添加独立数据源' : '添加新数据源'"
      width="600px"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      @close="handleAddDialogClose"
    >
      <el-form :model="inputForm" label-width="120px" @submit.prevent="handleSubmit">
        <el-form-item label="数据源名称" required>
          <el-input 
            v-model="inputForm.name" 
            placeholder="请输入数据源名称"
          />
        </el-form-item>
        <el-form-item label="数据源类型" required>
          <el-select v-model="inputForm.type" placeholder="选择数据源类型" style="width: 100%;" :disabled="isIndependentDataSourceMode">
            <el-option 
              v-if="!isIndependentDataSourceMode"
              label="Steam市场" 
              value="steam" 
              :disabled="isTypeDisabled('steam')"
            >
              <span>Steam市场</span>
              <span v-if="isTypeDisabled('steam')" style="color: var(--text-secondary); font-size: 12px; margin-left: 10px;">(已存在)</span>
            </el-option>
            <el-option 
              v-if="!isIndependentDataSourceMode"
              label="完美世界" 
              value="perfectworld" 
              :disabled="isTypeDisabled('perfectworld')"
            >
              <span>完美世界</span>
              <span v-if="isTypeDisabled('perfectworld')" style="color: var(--text-secondary); font-size: 12px; margin-left: 10px;">(已存在)</span>
            </el-option>
            <el-option 
              v-if="!isIndependentDataSourceMode"
              label="网易BUFF" 
              value="buff" 
              :disabled="isTypeDisabled('buff')"
            >
              <span>网易BUFF</span>
              <span v-if="isTypeDisabled('buff')" style="color: var(--text-secondary); font-size: 12px; margin-left: 10px;">(已存在)</span>
            </el-option>
            <el-option 
              v-if="!isIndependentDataSourceMode"
              label="悠悠有品" 
              value="youpin" 
              :disabled="isTypeDisabled('youpin')"
            >
              <span>悠悠有品</span>
              <span v-if="isTypeDisabled('youpin')" style="color: var(--text-secondary); font-size: 12px; margin-left: 10px;">(已存在)</span>
            </el-option>
            <el-option 
              v-if="!isIndependentDataSourceMode"
              label="CsFloat" 
              value="csfloat" 
              :disabled="isTypeDisabled('csfloat')"
            >
              <span>CsFloat</span>
              <span v-if="isTypeDisabled('csfloat')" style="color: var(--text-secondary); font-size: 12px; margin-left: 10px;">(已存在)</span>
            </el-option>
            <el-option 
              v-if="!isIndependentDataSourceMode"
              label="C5 GAME" 
              value="c5game" 
              :disabled="isTypeDisabled('c5game')"
            >
              <span>C5 GAME</span>
              <span v-if="isTypeDisabled('c5game')" style="color: var(--text-secondary); font-size: 12px; margin-left: 10px;">(已存在)</span>
            </el-option>
            <el-option
              v-if="!isIndependentDataSourceMode"
              label="IGXE"
              value="igxe"
              :disabled="isTypeDisabled('igxe')"
            >
              <span>IGXE</span>
              <span v-if="isTypeDisabled('igxe')" style="color: var(--text-secondary); font-size: 12px; margin-left: 10px;">(已存在)</span>
            </el-option>
            <el-option
              v-if="isIndependentDataSourceMode"
              label="CSQAQ"
              value="csqaq"
              :disabled="isIndependentTypeDisabled('csqaq')"
            >
              <span>CSQAQ</span>
              <span v-if="isIndependentTypeDisabled('csqaq')" style="color: var(--text-secondary); font-size: 12px; margin-left: 10px;">(已存在)</span>
            </el-option>
            <el-option 
              v-if="isIndependentDataSourceMode"
              label="SteamDT" 
              value="steamdt"
              :disabled="isIndependentTypeDisabled('steamdt')"
            >
              <span>SteamDT</span>
              <span v-if="isIndependentTypeDisabled('steamdt')" style="color: var(--text-secondary); font-size: 12px; margin-left: 10px;">(已存在)</span>
            </el-option>
          </el-select>
        </el-form-item>
        
        <!-- BUFF特有配置 -->
        <BuffForm
          v-if="inputForm.type === 'buff'"
          ref="buffFormRef"
          :form="inputForm"
          :is-edit-mode="false"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(inputForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleSubmit"
        />
        
        
        <!-- Steam特有配置 -->
        <SteamForm
          v-else-if="inputForm.type === 'steam' || inputForm.type === 'steam_login'"
          :form="inputForm"
          :is-edit-mode="false"
          @update:form="Object.assign(inputForm, $event)"
          @token-success="handleSubmit"
        />
        


        <!-- 完美世界APP特有配置 -->
        <PerfectWorldForm
          v-else-if="inputForm.type === 'perfectworld'"
          ref="perfectWorldFormRef"
          :form="inputForm"
          :is-edit-mode="false"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(inputForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleSubmit"
        />
        
        
        <!-- CsFloat特有配置 -->
        <CsfloatForm
          v-else-if="inputForm.type === 'csfloat'"
          ref="csfloatFormRef"
          :form="inputForm"
          :is-edit-mode="false"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(inputForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleSubmit"
        />
        
        <!-- C5 GAME特有配置 -->
        <C5GameForm
          v-else-if="inputForm.type === 'c5game'"
          ref="c5gameFormRef"
          :form="inputForm"
          :is-edit-mode="false"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(inputForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleSubmit"
        />

        <!-- IGXE特有配置 -->
        <IGXEForm
          v-else-if="inputForm.type === 'igxe'"
          ref="igxeFormRef"
          :form="inputForm"
          :is-edit-mode="false"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(inputForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleSubmit"
        />
        

        <!-- CSQAQ特有配置 -->
        <CsqaqForm
          v-else-if="inputForm.type === 'csqaq'"
          :form="inputForm"
          :is-edit-mode="false"
          @update:form="Object.assign(inputForm, $event)"
        />

        <!-- SteamDT特有配置 -->
        <SteamdtForm
          v-else-if="inputForm.type === 'steamdt'"
          :form="inputForm"
          :is-edit-mode="false"
          @update:form="Object.assign(inputForm, $event)"
        />
        
        <!-- 通用配置 -->
        <template v-else-if="inputForm.type && inputForm.type !== 'youpin' && inputForm.type !== 'steam' && inputForm.type !== 'perfectworld' && inputForm.type !== 'csfloat' && inputForm.type !== 'c5game' && inputForm.type !== 'igxe' && inputForm.type !== 'csqaq' && inputForm.type !== 'steamdt'">
          <el-form-item label="API地址">
            <el-input 
              v-model="inputForm.apiUrl" 
              placeholder="请输入API地址"
            />
          </el-form-item>
          <el-form-item label="API密钥">
            <el-input 
              v-model="inputForm.apiKey" 
              type="password"
              show-password
              placeholder="请输入API密钥"
            />
          </el-form-item>
        </template>
        
        <!-- 悠悠有品特有配置 -->
        <YoupinForm
          v-if="inputForm.type === 'youpin'"
          ref="youpinFormRef"
          :form="inputForm"
          :is-edit-mode="false"
          :proxy-address="proxyAddress"
          @update:form="Object.assign(inputForm, $event)"
          @update:proxyAddress="proxyAddress = $event"
          @token-success="handleSubmit"
        />
        
        
        <el-form-item v-if="['youpin', 'buff', 'steam', 'csfloat', 'c5game', 'igxe'].includes(inputForm.type)" label="数据源状态">
          <el-switch v-model="inputForm.enabled" />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="addDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="handleSubmit" :loading="submitting">
            添加数据源
          </el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 首次数据获取对话框 -->
    <el-dialog
      v-model="firstFetchDialogVisible"
      title="首次数据获取"
      width="420px"
      :close-on-click-modal="true"
      @closed="firstFetchLimitMode = null"
    >
      <div class="first-fetch-dialog-content">
        <!-- 第一步：选择全部获取或限制获取 -->
        <div v-if="!firstFetchLimitMode" class="first-fetch-step">
          <div class="first-fetch-actions">
            <el-button type="primary" size="large" @click="firstFetchLimitMode = 'confirm-all'" style="flex: 1;">
              全部获取
            </el-button>
            <el-button type="warning" size="large" @click="firstFetchLimitMode = 'select'" style="flex: 1;">
              限制获取
            </el-button>
          </div>
        </div>

        <!-- 全部获取确认 -->
        <div v-else-if="firstFetchLimitMode === 'confirm-all'" class="first-fetch-step">
          <p class="first-fetch-tip">将获取该数据源的全部历史数据，数据量较大时耗时较长，确认继续？</p>
          <div class="first-fetch-actions">
            <el-button @click="firstFetchLimitMode = null" style="flex: 1;">取消</el-button>
            <el-button type="primary" @click="handleFirstFetchAll" style="flex: 1;">确认获取</el-button>
          </div>
        </div>

        <!-- 第二步：选择限制类型 -->
        <div v-else-if="firstFetchLimitMode === 'select'" class="first-fetch-step">
          <div class="first-fetch-limit-types">
            <el-button type="primary" size="default" @click="firstFetchLimitMode = 'count'" style="flex: 1;">
              按照条数限制
            </el-button>
            <el-button type="primary" size="default" @click="firstFetchLimitMode = 'date'" style="flex: 1;">
              按时间限制
            </el-button>
          </div>
        </div>

        <!-- 按条数限制 -->
        <div v-else-if="firstFetchLimitMode === 'count'" class="first-fetch-step">
          <p class="first-fetch-tip">设置最多获取条数：</p>
          <el-input-number
            v-model="firstFetchLimitCount"
            :min="1"
            :max="100000"
            :controls="false"
            style="width: 100%;"
          />
          <div class="first-fetch-actions" style="margin-top: 16px;">
            <el-button type="primary" @click="handleFirstFetchLimitConfirm" style="flex: 1;">确认获取</el-button>
          </div>
        </div>

        <!-- 按时间限制 -->
        <div v-else-if="firstFetchLimitMode === 'date'" class="first-fetch-step">
          <p class="first-fetch-tip">获取该日期之后的数据：</p>
          <div
            ref="dateNavWrapperRef"
            class="ffetch-date-nav"
            :class="{ 'at-max': isFirstFetchPanelAtMax, 'at-min': isFirstFetchPanelAtMin }"
          >
            <el-date-picker
              v-model="firstFetchLimitDate"
              type="date"
              placeholder="请选择截止日期"
              style="width: 100%;"
              :disabled-date="disableFetchDates"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :teleported="false"
              @visible-change="onFirstFetchPickerVisible"
            />
          </div>
          <div class="first-fetch-actions" style="margin-top: 16px;">
            <el-button
              type="primary"
              @click="handleFirstFetchLimitConfirm"
              :disabled="!firstFetchLimitDate"
              style="flex: 1;"
            >
              确认获取
            </el-button>
          </div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>


<script>
import { ref, reactive, computed, nextTick } from 'vue'
import { Plus, User, Grid, Loading, CircleCheck, DataAnalysis, Setting } from '@element-plus/icons-vue'
import { useDataSource } from './useDataSource.js'
import { useSourceAutomation } from './Automation/useSourceAutomation.js'
import AutomationList from './Automation/AutomationList.vue'
import SteamForm from './TransactionSource/SteamForm/index.vue'
import YoupinForm from './TransactionSource/YoupinForm/index.vue'
import BuffForm from './TransactionSource/BuffForm/index.vue'
import PerfectWorldForm from './TransactionSource/PerfectWorldForm/index.vue'
import CsfloatForm from './TransactionSource/CsfloatForm/index.vue'
import C5GameForm from './TransactionSource/C5GameForm/index.vue'
import IGXEForm from './TransactionSource/IGXEForm/index.vue'
import CsqaqForm from './QuerySorurce/CsqaqForm/index.vue'
import SteamdtForm from './QuerySorurce/SteamdtForm/index.vue'

export default {
  name: 'DataSource',
  components: {
    Plus,
    User,
    Grid,
    Loading,
    CircleCheck,
    DataAnalysis,
    Setting,
    AutomationList,
    SteamForm,
    YoupinForm,
    BuffForm,
    PerfectWorldForm,
    CsfloatForm,
    C5GameForm,
    IGXEForm,
    CsqaqForm,
    SteamdtForm
  },
  setup() {
    const dsData = useDataSource()
    // reactive 包一层，模板/子组件中可直接访问其中的 ref（自动解包）
    const automation = reactive(useSourceAutomation(dsData.dataSources))
    // 编辑对话框当前数据源（用于展示其自动化配置）
    const editingSource = computed(() =>
      dsData.dataSources.value.find(s => s.dataID === dsData.editingSourceId.value) || null
    )
    // 某个数据源组内已创建的自动化（一键停止用）；传 steamID 时含该账号的自动搜索饰品
    const getGroupAutomations = (sources, steamID) => {
      const items = sources.flatMap(s => automation.getSourceAutomations(s))
      if (steamID && steamID !== '未设置') items.push(...automation.getAccountAutomations(steamID))
      return items.filter(i => i.task)
    }
    // Steam 数据源额外带上该账号的自动搜索饰品（仅已配置搜索配置的）
    const editingAutomations = computed(() => {
      const source = editingSource.value
      if (!source) return []
      const items = automation.getSourceAutomations(source)
      if (source.type === 'steam' && source.steamID) {
        items.push(...automation.getAccountAutomations(source.steamID).filter(i => i.available))
      }
      return items
    })

    // 首次数据获取弹窗状态
    const firstFetchDialogVisible = ref(false)
    const firstFetchLimitMode = ref(null) // null / 'select' / 'count' / 'date'
    const firstFetchLimitCount = ref(1000)
    const firstFetchLimitDate = ref('')
    const firstFetchCurrentType = ref('') // 'buff' / 'youpin' / 'csfloat' / 'steam' / 'c5game' / 'igxe'

    const openFirstFetchDialog = (type) => {
      firstFetchCurrentType.value = type
      firstFetchLimitMode.value = null
      firstFetchLimitCount.value = 1000
      firstFetchLimitDate.value = ''
      firstFetchDialogVisible.value = true
    }

    const handleFirstFetchAll = () => {
      firstFetchDialogVisible.value = false
      firstFetchLimitMode.value = null
      if (firstFetchCurrentType.value === 'buff') dsData.handleEditBuffCollectAll()
      else if (firstFetchCurrentType.value === 'youpin') dsData.handleEditCollectAll()
      else if (firstFetchCurrentType.value === 'csfloat') dsData.handleEditCsfloatCollectAll()
      else if (firstFetchCurrentType.value === 'c5game') dsData.handleEditC5gameCollectAll()
      else if (firstFetchCurrentType.value === 'igxe') dsData.handleEditIgxeCollectAll()
    }

    const handleFirstFetchLimitConfirm = () => {
      firstFetchDialogVisible.value = false
      const mode = firstFetchLimitMode.value
      if (firstFetchCurrentType.value === 'buff') {
        const params = { limitType: mode }
        if (mode === 'count') params.limitCount = firstFetchLimitCount.value
        if (mode === 'date') params.limitDate = firstFetchLimitDate.value
        dsData.handleEditBuffCollectAll(params)
      } else if (firstFetchCurrentType.value === 'youpin') {
        const params = { limitType: mode }
        if (mode === 'count') params.limitCount = firstFetchLimitCount.value
        if (mode === 'date') params.limitDate = firstFetchLimitDate.value
        dsData.handleEditCollectAll(params)
      } else if (firstFetchCurrentType.value === 'csfloat') {
        const params = { limitType: mode }
        if (mode === 'count') params.limitCount = firstFetchLimitCount.value
        if (mode === 'date') params.limitDate = firstFetchLimitDate.value
        dsData.handleEditCsfloatCollectAll(params)
      } else if (firstFetchCurrentType.value === 'steam') {
        const params = { limitType: mode }
        if (mode === 'count') params.limitCount = firstFetchLimitCount.value
        if (mode === 'date') params.limitDate = firstFetchLimitDate.value
        dsData.handleEditSteamCollectAll(params)
      } else if (firstFetchCurrentType.value === 'c5game') {
        const params = { limitType: mode }
        if (mode === 'count') params.limitCount = firstFetchLimitCount.value
        if (mode === 'date') params.limitDate = firstFetchLimitDate.value
        dsData.handleEditC5gameCollectAll(params)
      } else if (firstFetchCurrentType.value === 'igxe') {
        const params = { limitType: mode }
        if (mode === 'count') params.limitCount = firstFetchLimitCount.value
        if (mode === 'date') params.limitDate = firstFetchLimitDate.value
        dsData.handleEditIgxeCollectAll(params)
      }
    }

    const disableFetchDates = (time) => {
      const minDate = new Date('2012-01-01').getTime()
      return time.getTime() > Date.now() || time.getTime() < minDate
    }

    // ── 日历面板导航限制（MutationObserver 方案）──────────────────────────
    const dateNavWrapperRef = ref(null)
    const firstFetchPanelDate = ref(new Date())
    let panelObserver = null
    let snapLock = false

    const MIN_YEAR = 2012, MIN_MONTH = 0
    const getMaxYear = () => new Date().getFullYear()
    const getMaxMonth = () => new Date().getMonth()

    // 解析面板标题中的年月，如 "2026年 4月" → { year:2026, month:3 }
    const parsePanelHeader = (wrapper) => {
      const text = (wrapper.querySelector('.el-date-picker__header')?.textContent || '').replace(/\s+/g, '')
      const m = text.match(/(\d{4})年(\d{1,2})月/)
      return m ? { year: parseInt(m[1]), month: parseInt(m[2]) - 1 } : null
    }

    // 点击面板内的导航按钮（dir: 'prev'|'next'，isYear: 是否年跳转）
    const clickNavBtn = (wrapper, dir, isYear) => {
      const btns = wrapper.querySelectorAll(`.el-date-picker__${dir}-btn`)
      // prev: [0]=prev-year [1]=prev-month  |  next: [0]=next-month [1]=next-year
      const idx = dir === 'prev' ? (isYear ? 0 : 1) : (isYear ? 1 : 0)
      btns[idx]?.click()
    }

    // 强制将面板导航至目标年月
    const snapPanelTo = (wrapper, targetYear, targetMonth) => {
      const cur = parsePanelHeader(wrapper)
      if (!cur) return
      const diff = (cur.year - targetYear) * 12 + (cur.month - targetMonth)
      if (diff === 0) return
      const dir = diff > 0 ? 'prev' : 'next'
      const abs = Math.abs(diff)
      const years = Math.floor(abs / 12)
      const months = abs % 12
      for (let i = 0; i < years; i++) clickNavBtn(wrapper, dir, true)
      for (let i = 0; i < months; i++) clickNavBtn(wrapper, dir, false)
    }

    // MutationObserver 回调：检测是否越界并自动弹回
    const onPanelMutation = () => {
      if (snapLock) return
      const wrapper = dateNavWrapperRef.value
      if (!wrapper) return
      const cur = parsePanelHeader(wrapper)
      if (!cur) return

      const maxY = getMaxYear(), maxM = getMaxMonth()
      const isOver  = cur.year > maxY || (cur.year === maxY && cur.month > maxM)
      const isUnder = cur.year < MIN_YEAR || (cur.year === MIN_YEAR && cur.month < MIN_MONTH)

      if (isOver || isUnder) {
        snapLock = true
        const ty = isOver ? maxY : MIN_YEAR
        const tm = isOver ? maxM : MIN_MONTH
        snapPanelTo(wrapper, ty, tm)
        firstFetchPanelDate.value = new Date(ty, tm, 1)
        setTimeout(() => { snapLock = false }, 150)
      } else {
        firstFetchPanelDate.value = new Date(cur.year, cur.month, 1)
      }
    }

    const detachPanelObserver = () => {
      panelObserver?.disconnect()
      panelObserver = null
    }

    const attachPanelObserver = () => {
      detachPanelObserver()
      nextTick(() => {
        const wrapper = dateNavWrapperRef.value
        if (!wrapper) return
        const panel = wrapper.querySelector('.el-picker-panel')
        if (!panel) return
        onPanelMutation() // 初始检查
        panelObserver = new MutationObserver(onPanelMutation)
        panelObserver.observe(panel, { childList: true, subtree: true })
      })
    }

    const isFirstFetchPanelAtMax = computed(() => {
      const d = firstFetchPanelDate.value
      const now = new Date()
      return d.getFullYear() > now.getFullYear() ||
        (d.getFullYear() === now.getFullYear() && d.getMonth() >= now.getMonth())
    })

    const isFirstFetchPanelAtMin = computed(() => {
      const d = firstFetchPanelDate.value
      return d.getFullYear() < MIN_YEAR ||
        (d.getFullYear() === MIN_YEAR && d.getMonth() === MIN_MONTH)
    })

    // 日期选择器打开/关闭时挂载/卸载 Observer
    const onFirstFetchPickerVisible = (visible) => {
      if (visible) {
        firstFetchPanelDate.value = firstFetchLimitDate.value
          ? new Date(firstFetchLimitDate.value)
          : new Date()
        attachPanelObserver()
      } else {
        detachPanelObserver()
      }
    }

    return {
      ...dsData,
      automation,
      editingSource,
      editingAutomations,
      getGroupAutomations,
      firstFetchDialogVisible,
      firstFetchLimitMode,
      firstFetchLimitCount,
      firstFetchLimitDate,
      firstFetchCurrentType,
      openFirstFetchDialog,
      handleFirstFetchAll,
      handleFirstFetchLimitConfirm,
      disableFetchDates,
      dateNavWrapperRef,
      isFirstFetchPanelAtMax,
      isFirstFetchPanelAtMin,
      onFirstFetchPickerVisible,
    }
  }
}
</script>

<style scoped src="./styles.css"></style>
