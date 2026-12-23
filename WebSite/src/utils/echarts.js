// 按需引入 ECharts：只注册项目里用到的图表和组件，避免把整个 echarts（约 1MB）打进包里
// 新增图表类型或组件（如 scatter、toolbox）时，需要在这里补充注册，否则不会渲染
import { use } from 'echarts/core'
import { LineChart, BarChart, PieChart, CandlestickChart } from 'echarts/charts'
import {
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  DataZoomComponent,
  VisualMapComponent,
  MarkLineComponent,
  MarkPointComponent,
  AxisPointerComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

use([
  LineChart,
  BarChart,
  PieChart,
  CandlestickChart,
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  DataZoomComponent,
  VisualMapComponent,
  MarkLineComponent,
  MarkPointComponent,
  AxisPointerComponent,
  CanvasRenderer
])

export * from 'echarts/core'
