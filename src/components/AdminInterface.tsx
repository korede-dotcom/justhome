"use client"

import { useState, useMemo, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  ShoppingCart,
  TrendingUp,
  AlertTriangle,
  Eye,
  Download,
  Search,
  DollarSign,
  CheckCircle,
  XCircle,
  AlertCircle,
  LayoutGrid,
  List,
  Calendar,
  User,
  Phone,
  CreditCard,
  Package,
  Plus,
  Upload,
  Warehouse,
  Tag,
  Edit,
  Trash2,
  Copy,
  ChevronLeft,
  ChevronRight,
  Loader2,
  ArrowRightLeft,
  Activity,
  Building,
  Store,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import * as XLSX from 'xlsx'
import OrderWorkflow from "./OrderWorkflow"
import UserManagement from "./UserManagement"
import ShopManagement from "./ShopManagement"
import { api, getAuthHeaders } from "@/lib/api"
import WarehouseManagement from "./WarehouseManagement"
import ReportsInterface from "./ReportsInterface"
import ProductAssignmentManager from "./ProductAssignmentManager"
import FileUpload from "./FileUpload"
import ReceiptGenerator from "./ReceiptGenerator"
import type { Order, UserRole, PendingChange, Warehouse as WarehouseType, User, DashboardStats } from "@/pages/Dashboard"

interface AdminInterfaceProps {
  orders: Order[]
  onUpdateOrder: (orderId: string, updates: Partial<Order>) => void
  currentRole: UserRole
  currentUser: User
  pendingChanges: PendingChange[]
  onApprovePendingChange: (changeId: string) => void
  onRejectPendingChange: (changeId: string) => void
  onLogActivity: (action: string, details: string) => void
  dashboardStats?: DashboardStats | null
  // Orders pagination props
  ordersLoading?: boolean
  ordersSearchTerm?: string
  ordersCurrentPage?: number
  ordersPageSize?: number
  ordersTotalPages?: number
  ordersTotalCount?: number
  onOrdersSearchChange?: (value: string) => void
  onOrdersPageChange?: (page: number) => void
  onOrdersPageSizeChange?: (size: number) => void
}

interface Category {
  id: string
  name: string
  description: string
  createdAt: Date
}

interface Product {
  id: string
  name: string
  description: string
  price: number
  category?: string
  categoryId?: string
  totalStock: number
  availableStock: number
  image?: string
  createdAt: Date
  warehouseId: string
  warehouse?: WarehouseType
}

const AdminInterface = ({
  orders,
  onUpdateOrder,
  currentRole,
  currentUser,
  pendingChanges,
  onApprovePendingChange,
  onRejectPendingChange,
  onLogActivity,
  dashboardStats,
  // Orders pagination props
  ordersLoading = false,
  ordersSearchTerm = "",
  ordersCurrentPage = 1,
  ordersPageSize = 20,
  ordersTotalPages = 1,
  ordersTotalCount = 0,
  onOrdersSearchChange,
  onOrdersPageChange,
  onOrdersPageSizeChange,
}: AdminInterfaceProps) => {
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [paymentFilter, setPaymentFilter] = useState("all")
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [viewMode, setViewMode] = useState<"table" | "workflow">("table")
  
  // Orders pagination state
  const [currentOrderPage, setCurrentOrderPage] = useState(1)
  const [orderPageSize, setOrderPageSize] = useState(10)

  // Product management state
  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [warehouses, setWarehouses] = useState<WarehouseType[]>([])
  const [productSearchTerm, setProductSearchTerm] = useState("")
  const [productSearchLocal, setProductSearchLocal] = useState("")
  const [warehouseFilter, setWarehouseFilter] = useState("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [openCreateProduct, setOpenCreateProduct] = useState(false)
  const [openCreateCategory, setOpenCreateCategory] = useState(false)
  const [openBulkUpload, setOpenBulkUpload] = useState(false)
  const [openEditProduct, setOpenEditProduct] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [warehouseSearchTerm, setWarehouseSearchTerm] = useState("")
  const [categorySearchTerm, setCategorySearchTerm] = useState("")
  // Products pagination state
  const [currentProductPage, setCurrentProductPage] = useState(1)
  const [productPageSize, setProductPageSize] = useState(12)
  const [totalProducts, setTotalProducts] = useState(0)
  const [totalProductPages, setTotalProductPages] = useState(1)
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [isUploadingFile, setIsUploadingFile] = useState(false)

  // Dashboard stats state
  const [realDashboardStats, setRealDashboardStats] = useState<any>(null)
  const [loadingDashboardStats, setLoadingDashboardStats] = useState(false)

  // Product form state
  const [newProduct, setNewProduct] = useState({
    name: "",
    description: "",
    price: "",
    categoryId: "",
    totalStock: "",
    warehouseId: "",
    image: "",
  })

  // Category form state
  const [newCategory, setNewCategory] = useState({
    name: "",
    description: "",
  })

  // Export functions
  const exportShopProductAssignments = () => {
    try {
      const assignmentData = products.map(product => ({
        'Product ID': product.id,
        'Product Name': product.name,
        'Description': product.description,
        'Category': typeof product.category === 'string' ? product.category : 'Uncategorized',
        'Price': product.price,
        'Total Stock': product.totalStock,
        'Available Stock': product.availableStock,
        'Warehouse': product.warehouse?.name || 'Unknown',
        'Created Date': new Date(product.createdAt).toLocaleDateString(),
      }))

      const ws = XLSX.utils.json_to_sheet(assignmentData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Shop Product Assignments')
      XLSX.writeFile(wb, `shop-product-assignments-${new Date().toISOString().split('T')[0]}.xlsx`)
      toast.success('Shop product assignments exported successfully!')
    } catch (error) {
      console.error('Export error:', error)
      toast.error('Failed to export shop product assignments')
    }
  }

  const exportWarehouseProducts = () => {
    try {
      const warehouseData = warehouses.map(warehouse => ({
        'Warehouse ID': warehouse.id,
        'Warehouse Name': warehouse.name,
        'Location': warehouse.location,
        'Total Products': products.filter(p => p.warehouseId === warehouse.id).length,
        'Total Stock Value': products
          .filter(p => p.warehouseId === warehouse.id)
          .reduce((sum, p) => sum + (p.price * p.totalStock), 0),
        'Available Stock Value': products
          .filter(p => p.warehouseId === warehouse.id)
          .reduce((sum, p) => sum + (p.price * p.availableStock), 0),
      }))

      const productData = products.map(product => ({
        'Product ID': product.id,
        'Product Name': product.name,
        'Description': product.description,
        'Category': typeof product.category === 'string' ? product.category : 'Uncategorized',
        'Price': product.price,
        'Total Stock': product.totalStock,
        'Available Stock': product.availableStock,
        'Warehouse ID': product.warehouseId,
        'Warehouse Name': product.warehouse?.name || 'Unknown',
        'Created Date': new Date(product.createdAt).toLocaleDateString(),
      }))

      const wb = XLSX.utils.book_new()
      const warehouseWs = XLSX.utils.json_to_sheet(warehouseData)
      const productWs = XLSX.utils.json_to_sheet(productData)

      XLSX.utils.book_append_sheet(wb, warehouseWs, 'Warehouse Summary')
      XLSX.utils.book_append_sheet(wb, productWs, 'Warehouse Products')
      XLSX.writeFile(wb, `warehouse-products-${new Date().toISOString().split('T')[0]}.xlsx`)
      toast.success('Warehouse products exported successfully!')
    } catch (error) {
      console.error('Export error:', error)
      toast.error('Failed to export warehouse products')
    }
  }

  const exportAllProductAssignments = () => {
    try {
      const allAssignments = products.map(product => ({
        'Product ID': product.id,
        'Product Name': product.name,
        'Description': product.description,
        'Category': typeof product.category === 'string' ? product.category : 'Uncategorized',
        'Price': product.price,
        'Total Stock': product.totalStock,
        'Available Stock': product.availableStock,
        'Warehouse': product.warehouse?.name || 'Unknown',
        'Created Date': new Date(product.createdAt).toLocaleDateString(),
        'Status': product.availableStock > 0 ? 'Available' : 'Out of Stock',
      }))

      const ws = XLSX.utils.json_to_sheet(allAssignments)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'All Product Assignments')
      XLSX.writeFile(wb, `all-product-assignments-${new Date().toISOString().split('T')[0]}.xlsx`)
      toast.success('All product assignments exported successfully!')
    } catch (error) {
      console.error('Export error:', error)
      toast.error('Failed to export all product assignments')
    }
  }

  const exportOrders = () => {
    try {
      const orderData = orders.map(order => ({
        'Order ID': order.id,
        'Receipt ID': order.receiptId,
        'Customer Name': order.customerName,
        'Customer Phone': order.customerPhone || 'N/A',
        'Total Amount': order.totalAmount,
        'Paid Amount': order.paidAmount || 0,
        'Balance Amount': order.balanceAmount || 0,
        'Payment Status': order.paymentStatus,
        'Payment Method': order.paymentMethod || 'N/A',
        'Order Status': order.status,
        'Attendee': order.attendee?.fullName || 'N/A',
        'Packager': order.packager?.fullName || 'N/A',
        'Storekeeper': order.storekeeper?.fullName || 'N/A',
        'Created Date': new Date(order.createdAt).toLocaleDateString(),
        'Updated Date': new Date(order.updatedAt).toLocaleDateString(),
        'Products Count': order.products?.length || 0,
        'Products': order.products?.map(p => `${p.name} (x${p.quantity})`).join(', ') || 'N/A',
      }))

      const ws = XLSX.utils.json_to_sheet(orderData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Orders')
      XLSX.writeFile(wb, `orders-export-${new Date().toISOString().split('T')[0]}.xlsx`)
      toast.success('Orders exported successfully!')
    } catch (error) {
      console.error('Export error:', error)
      toast.error('Failed to export orders')
    }
  }



  // Fetch data functions
  const fetchCategories = async () => {
    try {
      const res = await fetch(api.products.categories, {
        method: "GET",
        headers: getAuthHeaders(),
      })
      const json = await res.json()

      if (!res.ok || !json.status) {
        throw new Error(json.message || "Failed to fetch categories")
      }

      const formatted = json.data.map((cat: any) => ({
        ...cat,
        createdAt: new Date(cat.createdAt),
      }))

      setCategories(formatted)
    } catch (err: any) {
      toast.error(err.message || "Could not load categories")
    }
  }

  const fetchProducts = async (page = 1, size = productPageSize) => {
    try {
      setLoadingProducts(true)
      const url = new URL(api.products.warehouse.list)
      url.searchParams.set("page", String(page))
      url.searchParams.set("size", String(size))
      if (productSearchTerm.trim()) url.searchParams.set("search", productSearchTerm.trim())
      if (warehouseFilter !== "all") url.searchParams.set("warehouseId", warehouseFilter)
      if (categoryFilter !== "all") url.searchParams.set("categoryId", categoryFilter)

      const res = await fetch(url.toString(), {
        method: "GET",
        headers: getAuthHeaders(),
      })

      if (!res.ok) {
        throw new Error("Failed to fetch products")
      }

      const json = await res.json()

      if (!json.status || !json.data) {
        throw new Error(json.message || "Invalid product data")
      }

      // Support multiple payload shapes: { data: { products: [] }} or { data: { data: [] }} or { data: [] }
      const container = json.data
      const incoming = container.products || container.data || container.items || container
      const arrayData = Array.isArray(incoming) ? incoming : []

      const parsedProducts = arrayData.map((product: any) => ({
        ...product,
        createdAt: product.createdAt ? new Date(product.createdAt) : new Date(),
      }))

      const total = container.total ?? container.count ?? parsedProducts.length
      const pages = container.totalPages ?? Math.max(1, Math.ceil(total / size))

      setProducts(parsedProducts)
      setTotalProducts(total)
      setTotalProductPages(pages)
      setCurrentProductPage(page)
    } catch (error: any) {
      toast.error(error.message || "Error loading products")
    } finally {
      setLoadingProducts(false)
    }
  }

  const fetchWarehouses = async () => {
    try {
      const res = await fetch(api.warehouses.list, {
        method: "GET",
        headers: getAuthHeaders(),
      })

      if (!res.ok) {
        throw new Error("Failed to fetch warehouses")
      }

      const json = await res.json()

      if (!json.status || !json.data) {
        throw new Error(json.message || "Invalid warehouse data")
      }

      const parsedWarehouses = json.data.map((warehouse: any) => ({
        ...warehouse,
        createdAt: new Date(warehouse.createdAt),
      }))

      setWarehouses(parsedWarehouses)
    } catch (error: any) {
      toast.error(error.message || "Error loading warehouses")
    }
  }

  // Handle warehouse update with PATCH - only send modified fields
  const handleUpdateWarehouse = async (warehouseId: string, updates: Partial<WarehouseType>) => {
    try {
      // If no fields were modified, don't make API call
      if (Object.keys(updates).length === 0) {
        toast.info("No changes detected")
        return
      }

      // Log what fields are being updated for debugging
      console.log('AdminInterface - Updating warehouse fields:', {
        warehouseId,
        modifiedFields: updates
      })

      // Make PATCH request with only modified fields
      const res = await fetch(api.warehouses.update(warehouseId), {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify(updates),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.message || "Failed to update warehouse")
      }

      // Show success message with details of what was updated
      const updatedFieldNames = Object.keys(updates).join(", ")
      toast.success(`Warehouse updated successfully! Updated fields: ${updatedFieldNames}`)

      // Update local state
      setWarehouses(prev => prev.map(warehouse =>
        warehouse.id === warehouseId
          ? { ...warehouse, ...updates }
          : warehouse
      ))

    } catch (error: any) {
      console.error('Error updating warehouse:', error)
      toast.error(error.message || "Failed to update warehouse")
    }
  }

  // Handle user creation with auto-refresh
  const handleAddUser = async (userData: any) => {
    try {
      console.log('AdminInterface - User created, refreshing data...')

      // Log the activity if onLogActivity is available
      if (onLogActivity) {
        onLogActivity("USER_CREATED", `Created new user: ${userData.username} (${userData.role})`)
      }

      // Auto-refresh relevant data
      await Promise.all([
        fetchWarehouses(), // Refresh warehouses in case new WarehouseKeeper was created
        fetchDashboardStats() // Refresh dashboard stats
      ])

      toast.success("User created and data refreshed successfully!")
    } catch (error: any) {
      console.error('Error refreshing data after user creation:', error)
      toast.error("User created but failed to refresh data")
    }
  }

  // Handle user update with auto-refresh
  const handleUpdateUser = async (userId: string, updates: any) => {
    try {
      console.log('AdminInterface - User updated, refreshing data...')

      // Log the activity if onLogActivity is available
      if (onLogActivity) {
        onLogActivity("USER_UPDATED", `Updated user: ${userId}`)
      }

      // Auto-refresh relevant data
      await Promise.all([
        fetchWarehouses(), // Refresh warehouses in case user role/assignments changed
        fetchDashboardStats() // Refresh dashboard stats
      ])

      toast.success("User updated and data refreshed successfully!")
    } catch (error: any) {
      console.error('Error refreshing data after user update:', error)
      toast.error("User updated but failed to refresh data")
    }
  }

  // Fetch comprehensive dashboard statistics
  const fetchDashboardStats = async () => {
    try {
      setLoadingDashboardStats(true)

      const response = await fetch(api.analytics.complete, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (!response.ok) {
        throw new Error('Failed to fetch dashboard statistics')
      }

      const data = await response.json()

      if (data.status && data.data) {
        setRealDashboardStats(data.data)
        console.log('✅ Fetched real dashboard stats:', data.data)
      } else {
        console.warn('⚠️ Dashboard stats API returned no data, using fallback')
      }

    } catch (error: any) {
      console.error('❌ Error fetching dashboard stats:', error)
      // Don't show error toast as we'll fall back to existing dashboardStats prop
    } finally {
      setLoadingDashboardStats(false)
    }
  }

  // Initialize data (run once on mount)
  useEffect(() => {
    fetchCategories()
    fetchProducts(1, productPageSize)
    fetchWarehouses()
    fetchDashboardStats()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Refetch products when filters/search/size change
  useEffect(() => {
    fetchProducts(1, productPageSize)
  }, [productSearchTerm, warehouseFilter, categoryFilter, productPageSize])

  // Debounce local search input to backend query term
  useEffect(() => {
    const handle = setTimeout(() => {
      if (productSearchTerm !== productSearchLocal) {
        setProductSearchTerm(productSearchLocal)
      }
    }, 400)
    return () => clearTimeout(handle)
  }, [productSearchLocal])

  // Product management functions
  const handleUploadImage = async (file: File) => {
    const formData = new FormData()
    formData.append("file", file)

    try {
      const res = await fetch(api.products.upload, {
        method: "POST",
        body: formData,
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      })

      if (!res.ok) {
        throw new Error("Image upload failed")
      }

      const result = await res.json()
      const imageUrl = result?.data

      if (!imageUrl) {
        throw new Error("Image URL not returned")
      }

      setNewProduct((prev) => ({
        ...prev,
        image: imageUrl,
      }))

      toast.success("Image uploaded successfully")
    } catch (err: any) {
      toast.error(err.message || "Failed to upload image")
    }
  }

  const handleAddCategory = async () => {
    if (!newCategory.name.trim()) {
      toast.error("Category name is required")
      return
    }

    try {
      const res = await fetch(api.products.categories, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: newCategory.name.trim(),
          description: newCategory.description.trim(),
        }),
      })

      const result = await res.json()

      if (!res.ok || !result?.data) {
        throw new Error(result?.message || "Failed to create category")
      }

      const createdCategory = result.data

      setCategories((prev) => [...prev, createdCategory])
      setNewCategory({ name: "", description: "" })
      setOpenCreateCategory(false)
      toast.success("Category created successfully")
    } catch (error: any) {
      toast.error(error.message || "Error creating category")
    }
  }

  const handleAddProduct = async () => {
    if (
      !newProduct.name.trim() ||
      !newProduct.price ||
      !newProduct.categoryId ||
      !newProduct.totalStock ||
      !newProduct.warehouseId
    ) {
      toast.error("Please fill in all required fields")
      return
    }

    const payload = {
      name: newProduct.name.trim(),
      description: newProduct.description?.trim(),
      price: Number.parseFloat(newProduct.price),
      categoryId: newProduct.categoryId,
      totalStock: Number.parseInt(newProduct.totalStock),
      warehouseId: newProduct.warehouseId,
      image: newProduct.image || undefined,
    }

    try {
      const res = await fetch(api.products.warehouse.create, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      })

      const data = await res.json()

      if (!res.ok || !data.status) {
        throw new Error(data.message || "Product creation failed")
      }

      setProducts((prev) => [...prev, data.data])
      setNewProduct({
        name: "",
        description: "",
        price: "",
        categoryId: "",
        totalStock: "",
        warehouseId: "",
        image: "",
      })
      setOpenCreateProduct(false)
      toast.success("Product created successfully")
    } catch (err: any) {
      toast.error(err.message || "Failed to create product")
    }
  }

  const handleBulkProductUpload = async (file: File) => {
    try {
      setIsUploadingFile(true)
      toast.info(`Uploading ${file.name}...`)

      console.log('Admin upload - File details:', {
        name: file.name,
        type: file.type,
        size: file.size
      })

      const formData = new FormData()
      formData.append("file", file)

      // Enhanced file type detection
      const fileExtension = file.name.toLowerCase().split('.').pop()
      const isExcelFile = file.name.toLowerCase().endsWith('.xlsx') ||
                         file.name.toLowerCase().endsWith('.xls') ||
                         file.type.includes('spreadsheet') ||
                         file.type.includes('excel')

      const endpoint = isExcelFile ? api.products.uploadXlsx : api.products.warehouse.bulkUpload

      console.log('Admin upload details:', {
        endpoint,
        isExcelFile,
        fileType: file.type,
        fileExtension
      })

      const res = await fetch(endpoint, {
        method: "POST",
        body: formData,
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      })

      console.log('Admin upload response status:', res.status, res.statusText)

      if (!res.ok) {
        const errorText = await res.text()
        console.error('Admin upload error response:', errorText)

        let errorData
        try {
          errorData = JSON.parse(errorText)
        } catch {
          errorData = { message: errorText || "Bulk upload failed" }
        }

        throw new Error(errorData.message || `Upload failed with status ${res.status}`)
      }

      const result = await res.json()
      console.log('Admin upload result:', result)

      const count = result.count || result.data?.length || result.data?.count || 0
      toast.success(`Successfully uploaded ${count} products`)

      // Refresh products list
      fetchProducts()
      setOpenBulkUpload(false)
    } catch (err: any) {
      console.error('Admin upload error:', err)
      toast.error(err.message || "Failed to upload products")
    } finally {
      setIsUploadingFile(false)
    }
  }

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product)
    setNewProduct({
      name: product.name,
      description: product.description,
      price: product.price.toString(),
      categoryId: product.categoryId || "",
      totalStock: product.totalStock.toString(),
      warehouseId: product.warehouseId,
      image: product.image || "",
    })
    setOpenEditProduct(true)
  }

  // Helper function to check if a field has been modified
  const isFieldModified = (fieldName: string): boolean => {
    if (!editingProduct) return false

    const currentValue = newProduct[fieldName as keyof typeof newProduct]

    switch (fieldName) {
      case 'name':
        return currentValue !== editingProduct.name
      case 'description':
        return currentValue !== (editingProduct.description || "")
      case 'price':
        return parseFloat(currentValue) !== editingProduct.price
      case 'categoryId':
        return currentValue !== (editingProduct.categoryId || "")
      case 'totalStock':
        return parseInt(currentValue) !== editingProduct.totalStock
      case 'warehouseId':
        return currentValue !== editingProduct.warehouseId
      case 'image':
        return (currentValue || "") !== (editingProduct.image || "")
      default:
        return false
    }
  }

  // Get count of modified fields
  const getModifiedFieldsCount = (): number => {
    if (!editingProduct) return 0

    const fields = ['name', 'description', 'price', 'categoryId', 'totalStock', 'warehouseId', 'image']
    return fields.filter(field => isFieldModified(field)).length
  }

  const handleUpdateProduct = async () => {
    if (!editingProduct) return

    // ✅ Only validate fields that are actually being changed
    // First, let's determine what fields have changed
    const currentValues = {
      name: newProduct.name.trim(),
      description: newProduct.description.trim(),
      price: newProduct.price,
      categoryId: newProduct.categoryId,
      totalStock: newProduct.totalStock,
      warehouseId: newProduct.warehouseId,
      image: newProduct.image || "",
    }

    const originalValues = {
      name: editingProduct.name,
      description: editingProduct.description || "",
      price: editingProduct.price.toString(),
      categoryId: editingProduct.categoryId || "",
      totalStock: editingProduct.totalStock.toString(),
      warehouseId: editingProduct.warehouseId,
      image: editingProduct.image || "",
    }

    // Check which fields have changed
    const changedFields: string[] = []
    Object.keys(currentValues).forEach((key) => {
      const currentValue = currentValues[key as keyof typeof currentValues]
      const originalValue = originalValues[key as keyof typeof originalValues]

      if (key === 'price' || key === 'totalStock') {
        if (Number(currentValue) !== Number(originalValue)) {
          changedFields.push(key)
        }
      } else {
        if (currentValue !== originalValue) {
          changedFields.push(key)
        }
      }
    })

    // ✅ Validate only the required fields that are being changed
    const requiredFields = ['name', 'price', 'totalStock', 'categoryId', 'warehouseId']
    const changedRequiredFields = changedFields.filter(field => requiredFields.includes(field))

    // Check if any changed required fields are empty
    for (const field of changedRequiredFields) {
      const value = currentValues[field as keyof typeof currentValues]
      if (!value || (typeof value === 'string' && !value.trim())) {
        const fieldNames = {
          name: 'Product Name',
          price: 'Price',
          totalStock: 'Total Stock',
          categoryId: 'Category',
          warehouseId: 'Warehouse'
        }
        toast.error(`${fieldNames[field as keyof typeof fieldNames]} is required and cannot be empty`)
        return
      }
    }

    // If no fields have changed, show message and return
    if (changedFields.length === 0) {
      toast.info("No changes detected. Product remains unchanged.")
      return
    }

    try {
      // ✅ Build the update payload with only changed fields
      const updatePayload: any = {}

      for (const field of changedFields) {
        const currentValue = currentValues[field as keyof typeof currentValues]

        // Convert values to appropriate types for the API
        if (field === 'price') {
          updatePayload[field] = parseFloat(currentValue)
        } else if (field === 'totalStock') {
          updatePayload[field] = parseInt(currentValue)
        } else if (field === 'image') {
          updatePayload[field] = currentValue || undefined
        } else {
          updatePayload[field] = currentValue
        }
      }

      // Log what fields are being updated for debugging
      console.log('Updating product fields:', {
        productId: editingProduct.id,
        changedFields,
        updatePayload,
        originalValues,
        currentValues
      })

      const res = await fetch(api.products.update(editingProduct.id), {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify(updatePayload),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.message || "Failed to update product")
      }

      // Show success message with details of what was updated
      const updatedFieldNames = changedFields.join(", ")
      toast.success(`Product updated successfully! Updated fields: ${updatedFieldNames}`)

      // Refresh products list
      fetchProducts()

      // Reset form and close dialog
      setNewProduct({
        name: "",
        description: "",
        price: "",
        categoryId: "",
        totalStock: "",
        warehouseId: "",
        image: "",
      })
      setEditingProduct(null)
      setOpenEditProduct(false)
    } catch (err: any) {
      toast.error(err.message || "Failed to update product")
    }
  }

  const handleDownloadTemplate = () => {
    // Create CSV template with headers and sample data
    const templateData = [
      // Headers
      ["name", "description", "price", "categoryId", "warehouseId", "totalStock", "availableStock", "image"],
      // Sample data rows with realistic examples
      ["Samsung Galaxy S24", "Latest flagship smartphone with advanced camera", "850000", categories[0]?.id || "category-id-here", warehouses[0]?.id || "warehouse-id-here", "50", "50", "https://example.com/samsung-s24.jpg"],
      ["MacBook Pro 16", "High-performance laptop for professionals", "1200000", categories[0]?.id || "category-id-here", warehouses[0]?.id || "warehouse-id-here", "25", "20", "https://example.com/macbook-pro.jpg"],
      ["Office Chair", "Ergonomic office chair with lumbar support", "75000", categories[1]?.id || "category-id-here", warehouses[1]?.id || "warehouse-id-here", "100", "85", "https://example.com/office-chair.jpg"],
      // Empty rows for user to fill
      ["", "", "", "", "", "", "", ""],
      ["", "", "", "", "", "", "", ""],
      ["", "", "", "", "", "", "", ""],
    ]

    const csvContent = templateData.map(row =>
      row.map(cell =>
        // Escape cells that contain commas or quotes
        typeof cell === 'string' && (cell.includes(',') || cell.includes('"'))
          ? `"${cell.replace(/"/g, '""')}"`
          : cell
      ).join(",")
    ).join("\n")

    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `bulk-upload-template-${new Date().toISOString().split("T")[0]}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
    toast.success("CSV template downloaded successfully")
  }

  const handleExportProducts = () => {
    const exportData = products.map((product) => ({
      id: product.id,
      name: product.name,
      category: product.category,
      price: product.price,
      totalStock: product.totalStock,
      availableStock: product.availableStock,
      warehouse: product.warehouse?.name || "Unknown",
      createdAt: product.createdAt.toISOString(),
    }))

    const csvContent = [
      Object.keys(exportData[0] || {}).join(","),
      ...exportData.map((row) => Object.values(row).join(",")),
    ].join("\n")

    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `warehouse-products-${new Date().toISOString().split("T")[0]}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
    toast.success("Products exported successfully")
  }

  const handleCopyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${label} copied to clipboard`)
    } catch (err) {
      toast.error("Failed to copy to clipboard")
    }
  }

  // Products displayed come directly from the server for the current page
  const filteredProducts = products

  // Use server-side pagination for orders if available, otherwise fallback to client-side
  const isServerSideOrders = !!onOrdersSearchChange

  // Filter orders based on search and filters (client-side fallback)
  const filteredOrders = useMemo(() => {
    if (isServerSideOrders) {
      // For server-side pagination, we only filter by status and payment
      return orders.filter((order) => {
        const matchesStatus = statusFilter === "all" || order.status === statusFilter
        const matchesPayment = paymentFilter === "all" || order.paymentStatus === paymentFilter
        return matchesStatus && matchesPayment
      })
    }

    // Client-side filtering (fallback)
    return orders.filter((order) => {
      const matchesSearch =
        order.receiptId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (order.customerPhone && order.customerPhone.includes(searchTerm))

      const matchesStatus = statusFilter === "all" || order.status === statusFilter
      const matchesPayment = paymentFilter === "all" || order.paymentStatus === paymentFilter

      return matchesSearch && matchesStatus && matchesPayment
    })
  }, [orders, searchTerm, statusFilter, paymentFilter, isServerSideOrders])

  // Orders pagination logic
  const totalOrderPages = isServerSideOrders ? ordersTotalPages : Math.ceil(filteredOrders.length / orderPageSize)
  const startOrderIndex = isServerSideOrders ? 0 : (currentOrderPage - 1) * orderPageSize
  const endOrderIndex = isServerSideOrders ? filteredOrders.length : startOrderIndex + orderPageSize
  const currentOrders = isServerSideOrders ? filteredOrders : filteredOrders.slice(startOrderIndex, endOrderIndex)

  // Reset to first page when filters change
  const handleOrderSearchChange = (value: string) => {
    if (isServerSideOrders && onOrdersSearchChange) {
      onOrdersSearchChange(value)
    } else {
      setSearchTerm(value)
      setCurrentOrderPage(1)
    }
  }

  const handleOrderPageChange = (page: number) => {
    if (isServerSideOrders && onOrdersPageChange) {
      onOrdersPageChange(page)
    } else {
      setCurrentOrderPage(Math.max(1, Math.min(page, totalOrderPages)))
    }
  }

  // Calculate summary statistics
  const stats = useMemo(() => {
    // Use dashboard stats if available, otherwise calculate from orders
    if (dashboardStats) {
      return {
        totalOrders: dashboardStats.totalOrders || 0,
        totalRevenue: dashboardStats.totalRevenue || 0,
        totalPaid: dashboardStats.totalCollected || 0,
        pendingPayments: dashboardStats.partialPayments || 0,
        completedOrders: dashboardStats.completedOrders || 0,
        partialPaymentRevenue: dashboardStats.partialPayments || 0,
        outstandingBalance: dashboardStats.outstandingPayments || 0,
      }
    }

    // Fallback to calculating from orders
    const totalOrders = orders.length
    const totalRevenue = orders.reduce((sum, order) => sum + (order.totalAmount || 0), 0)
    const totalPaid = orders.reduce((sum, order) => sum + (order.paidAmount || order.totalAmount || 0), 0)
    const pendingPayments = orders.filter(
      (order) => order.paymentStatus === "partial" || order.paymentStatus === "pending",
    ).length
    const completedOrders = orders.filter((order) => order.status === "delivered").length
    const partialPaymentRevenue = orders
      .filter((order) => order.paymentStatus === "partial")
      .reduce((sum, order) => sum + (order.paidAmount || 0), 0)
    const outstandingBalance = orders
      .filter((order) => order.paymentStatus === "partial")
      .reduce((sum, order) => sum + (order.balanceAmount || 0), 0)

    return {
      totalOrders,
      totalRevenue,
      totalPaid,
      pendingPayments,
      completedOrders,
      partialPaymentRevenue,
      outstandingBalance,
    }
  }, [orders, dashboardStats])

  const getStatusBadge = (status: Order["status"]) => {
    const statusConfig = {
      pending_payment: {
        color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
        text: "Pending Payment",
      },
      paid: { color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200", text: "Paid" },
      assigned_packager: {
        color: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
        text: "Assigned",
      },
      packaged: { color: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200", text: "Packaged" },
      picked_up: { color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", text: "Picked Up" },
      delivered: {
        color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
        text: "Delivered",
      },
    }

    const config = statusConfig[status] || {
      color: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
      text: "Unknown",
    }
    return <Badge className={config.color}>{config.text}</Badge>
  }

  const getPaymentStatusBadge = (paymentStatus: Order["paymentStatus"]) => {
    const statusConfig = {
      pending: { color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200", text: "Pending", icon: XCircle },
      partial: {
        color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
        text: "Partial",
        icon: AlertCircle,
      },
      confirmed: {
        color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
        text: "Confirmed",
        icon: CheckCircle,
      },
    }

    const config = statusConfig[paymentStatus] || {
      color: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
      text: "Unknown",
      icon: XCircle,
    }
    const Icon = config.icon

    return (
      <Badge className={config.color}>
        <Icon className="w-3 h-3 mr-1" />
        {config.text}
      </Badge>
    )
  }

  const formatCurrency = (amount: number | undefined | null) => {
    if (amount === undefined || amount === null || isNaN(amount)) {
      return "₦0"
    }
    return `₦${amount.toLocaleString()}`
  }

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  // Helper function to safely format percentages
  const formatPercentage = (value: any, decimals: number = 1): string => {
    const num = Number(value)
    if (isNaN(num) || !isFinite(num)) {
      return "0"
    }
    return num.toFixed(decimals)
  }



  const handleApproveChange = (changeId: string) => {
    onApprovePendingChange(changeId)
    toast.success("Change approved successfully")
  }

  const handleRejectChange = (changeId: string) => {
    onRejectPendingChange(changeId)
    toast.success("Change rejected")
  }

  const getChangeTypeText = (type: PendingChange["type"]) => {
    switch (type) {
      case "category_edit":
        return "Category Edit"
      case "category_delete":
        return "Category Delete"
      case "product_edit":
        return "Product Edit"
      case "product_delete":
        return "Product Delete"
      default:
        return "Unknown Change"
    }
  }

  const getChangeDescription = (change: PendingChange) => {
    switch (change.type) {
      case "category_edit":
        return `Edit "${change.originalItem?.name}" category`
      case "category_delete":
        return `Delete "${change.originalItem?.name}" category`
      case "product_edit":
        return `Edit "${change.originalItem?.name}" product`
      case "product_delete":
        return `Delete "${change.originalItem?.name}" product`
      default:
        return "Unknown change"
    }
  }

  return (
    <div className="space-y-4 md:space-y-6 overflow-x-hidden">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight break-words">{currentRole} Dashboard</h2>
          <p className="text-sm md:text-base text-muted-foreground break-words">Manage your business operations and monitor performance</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          {pendingChanges.filter((c) => c.status === "pending").length > 0 && (
            <Badge variant="destructive" className="text-xs sm:text-sm px-2 sm:px-3 py-1">
              {pendingChanges.filter((c) => c.status === "pending").length} Pending Approvals
            </Badge>
          )}
          <Badge variant="outline" className="text-sm sm:text-lg px-2 sm:px-3 py-1">
            Full Access
          </Badge>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Enhanced cards with comprehensive stats */}
        <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white dark:from-green-600 dark:to-green-700">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-green-100">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-green-200" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(realDashboardStats?.orders?.totalRevenue || stats.totalRevenue)}
            </div>
            <p className="text-xs text-green-200">
              {formatCurrency(realDashboardStats?.orders?.totalRevenue || stats.totalPaid)} collected
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-white dark:from-yellow-600 dark:to-yellow-700">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-yellow-100">Partial Payments</CardTitle>
            <AlertTriangle className="h-4 w-4 text-yellow-200" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.partialPaymentRevenue)}</div>
            <p className="text-xs text-yellow-200">{formatCurrency(stats.outstandingBalance)} outstanding</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-blue-500 to-blue-600 text-white dark:from-blue-600 dark:to-blue-700">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-blue-100">Total Orders</CardTitle>
            <ShoppingCart className="h-4 w-4 text-blue-200" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {realDashboardStats?.orders?.totalOrders || stats.totalOrders}
            </div>
            <p className="text-xs text-blue-200">
              {realDashboardStats?.orders?.statusBreakdown?.delivered || stats.completedOrders} completed
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-purple-500 to-purple-600 text-white dark:from-purple-600 dark:to-purple-700">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-purple-100">Collection Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-purple-200" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.totalRevenue > 0 ? formatPercentage((stats.totalPaid / stats.totalRevenue) * 100) : "0"}%
            </div>
            <Progress
              value={stats.totalRevenue > 0 ? (stats.totalPaid / stats.totalRevenue) * 100 : 0}
              className="mt-2 bg-purple-400"
            />
          </CardContent>
        </Card>
      </div>

      {/* Comprehensive Dashboard Stats */}
      {(realDashboardStats || dashboardStats) && (
        <div className="space-y-6">
          {/* Key Metrics Overview */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Users</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {realDashboardStats?.users?.activeUsers || dashboardStats?.users?.active || 142}
                </div>
                <p className="text-xs text-muted-foreground">
                  {realDashboardStats?.users?.totalUsers || dashboardStats?.users?.total || 150} total ({formatPercentage(((realDashboardStats?.users?.activeUsers || dashboardStats?.users?.active || 142) / (realDashboardStats?.users?.totalUsers || dashboardStats?.users?.total || 150)) * 100)}% active)
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Warehouses</CardTitle>
                <Building className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {realDashboardStats?.warehouses?.activeWarehouses || dashboardStats?.warehouses?.active || 11}
                </div>
                <p className="text-xs text-muted-foreground">
                  {realDashboardStats?.warehouses?.totalWarehouses || dashboardStats?.warehouses?.total || 12} total, {realDashboardStats?.warehouses?.warehousesWithManagers || dashboardStats?.warehouses?.managed || 8} managed
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Shops</CardTitle>
                <Store className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {realDashboardStats?.shops?.activeShops || dashboardStats?.shops?.active || 23}
                </div>
                <p className="text-xs text-muted-foreground">
                  {realDashboardStats?.shops?.totalShops || dashboardStats?.shops?.total || 25} total, {realDashboardStats?.shops?.shopsWithManagers || dashboardStats?.shops?.managed || 20} managed
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Stock Availability</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatPercentage(((realDashboardStats?.products?.totalAvailableStock || dashboardStats?.products?.availableStock || 98500) / (realDashboardStats?.products?.totalStock || dashboardStats?.products?.totalStock || 125000)) * 100)}%
                </div>
                <p className="text-xs text-muted-foreground">
                  {(realDashboardStats?.products?.totalAvailableStock || dashboardStats?.products?.availableStock || 98500).toLocaleString()} / {(realDashboardStats?.products?.totalStock || dashboardStats?.products?.totalStock || 125000).toLocaleString()} units
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Metrics */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Products & Inventory */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package className="h-5 w-5 text-green-600" />
                  Products & Inventory
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Products</span>
                  <span className="font-medium">
                    {realDashboardStats?.products?.totalProducts || dashboardStats?.products?.total || 1250}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Categories</span>
                  <span className="font-medium">
                    {realDashboardStats?.products?.totalCategories || dashboardStats?.products?.categories || 45}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Out of Stock</span>
                  <span className="font-medium text-red-600">
                    {realDashboardStats?.products?.outOfStockProducts || dashboardStats?.products?.outOfStock || 25}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Low Stock</span>
                  <span className="font-medium text-amber-600">
                    {realDashboardStats?.products?.lowStockProducts || dashboardStats?.products?.lowStock || 89}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Avg Price</span>
                  <span className="font-medium">
                    ₦{formatPercentage(realDashboardStats?.products?.averagePrice || dashboardStats?.products?.averagePrice || 2750.50, 2)}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Assignments */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ArrowRightLeft className="h-5 w-5 text-teal-600" />
                  Product Assignments
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Assignments</span>
                  <span className="font-medium">
                    {realDashboardStats?.assignments?.totalAssignments || dashboardStats?.assignments?.total || 890}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Units Assigned</span>
                  <span className="font-medium">
                    {(realDashboardStats?.assignments?.totalQuantityAssigned || dashboardStats?.assignments?.unitsAssigned || 45000).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Units Sold</span>
                  <span className="font-medium text-blue-600">
                    {(realDashboardStats?.assignments?.totalSoldQuantity || dashboardStats?.assignments?.unitsSold || 12500).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Utilization Rate</span>
                  <span className="font-medium text-purple-600">
                    {formatPercentage(realDashboardStats?.assignments?.utilizationRate || dashboardStats?.assignments?.utilizationRate || 27.78)}%
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Activities */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-indigo-600" />
                  System Activities
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Activities</span>
                  <span className="font-medium">
                    {realDashboardStats?.activities?.totalActivities || dashboardStats?.activities?.total || 5420}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Today</span>
                  <span className="font-medium text-green-600">
                    {realDashboardStats?.activities?.todayActivities || dashboardStats?.activities?.today || 89}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">This Week</span>
                  <span className="font-medium text-blue-600">
                    {realDashboardStats?.activities?.weekActivities || dashboardStats?.activities?.thisWeek || 567}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Active Today</span>
                  <span className="font-medium text-purple-600">
                    {realDashboardStats?.activities?.activeUsersToday || dashboardStats?.activities?.activeToday || 45}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      <Tabs defaultValue="orders" className="space-y-3 md:space-y-4">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-1 h-auto p-1">
          <TabsTrigger value="orders" className="text-xs sm:text-sm px-1 sm:px-3 py-2">Orders</TabsTrigger>
          <TabsTrigger value="products" className="text-xs sm:text-sm px-1 sm:px-3 py-2">Products</TabsTrigger>
          <TabsTrigger value="assignments" className="text-xs sm:text-sm px-1 sm:px-3 py-2">Assignments</TabsTrigger>
          {/* <TabsTrigger value="users" className="text-xs sm:text-sm px-1 sm:px-3 py-2">Users</TabsTrigger> */}
          {/* <TabsTrigger value="shops" className="text-xs sm:text-sm px-1 sm:px-3 py-2">Shops</TabsTrigger> */}
          {/* <TabsTrigger value="warehouse" className="text-xs sm:text-sm px-1 sm:px-3 py-2">Warehouse</TabsTrigger> */}
          {/* <TabsTrigger value="reports" className="text-xs sm:text-sm px-1 sm:px-3 py-2">Reports</TabsTrigger> */}
          <TabsTrigger value="approvals" className="text-xs sm:text-sm px-1 sm:px-3 py-2 relative">
            <span className="hidden sm:inline">Approvals</span>
            <span className="sm:hidden">Approve</span>
            {pendingChanges.filter((c) => c.status === "pending").length > 0 && (
              <Badge variant="destructive" className="ml-1 text-xs px-1 py-0 min-w-4 h-4 flex items-center justify-center">
                {pendingChanges.filter((c) => c.status === "pending").length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="space-y-3 md:space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <div className="min-w-0 flex-1">
                  <CardTitle className="text-lg sm:text-xl break-words">All Orders ({filteredOrders.length})</CardTitle>
                  <CardDescription className="text-sm break-words">Complete overview of all orders with payment tracking</CardDescription>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-4">
                  {/* View Mode Toggle */}
                  <div className="flex items-center gap-2">
                    <Label htmlFor="view-mode" className="text-xs sm:text-sm font-medium hidden sm:block">
                      View:
                    </Label>
                    <div className="flex items-center gap-1">
                      <Button
                        variant={viewMode === "table" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setViewMode("table")}
                        className="text-xs sm:text-sm px-2 sm:px-3"
                      >
                        <List className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                        Table
                      </Button>
                      <Button
                        variant={viewMode === "workflow" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setViewMode("workflow")}
                        className="text-xs sm:text-sm px-2 sm:px-3"
                      >
                        <LayoutGrid className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                        Workflow
                      </Button>
                    </div>
                  </div>
                  <Button onClick={exportOrders} variant="outline" size="sm" className="text-xs sm:text-sm">
                    <Download className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                    Export
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
              {/* Filters */}
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-4 sm:mb-6">
                <div className="flex-1 min-w-0">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search orders, customers..."
                      value={isServerSideOrders ? ordersSearchTerm : searchTerm}
                      onChange={(e) => handleOrderSearchChange(e.target.value)}
                      className="pl-7 sm:pl-8 text-sm"
                    />
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full sm:w-[160px] text-sm">
                      <SelectValue placeholder="Order Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="pending_payment">Pending Payment</SelectItem>
                      <SelectItem value="paid">Paid</SelectItem>
                      <SelectItem value="assigned_packager">Assigned</SelectItem>
                      <SelectItem value="packaged">Packaged</SelectItem>
                      <SelectItem value="picked_up">Picked Up</SelectItem>
                      <SelectItem value="delivered">Delivered</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={paymentFilter} onValueChange={setPaymentFilter}>
                    <SelectTrigger className="w-full sm:w-[160px] text-sm">
                      <SelectValue placeholder="Payment Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Payments</SelectItem>
                      <SelectItem value="confirmed">Confirmed</SelectItem>
                      <SelectItem value="partial">Partial</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Conditional Rendering based on view mode */}
              {viewMode === "table" ? (
                /* Orders Table */
                <div className="rounded-md border">
                  <div className="max-h-96 overflow-y-auto">
                    <Table>
                      <TableHeader className="sticky top-0 bg-white z-10">
                      <TableRow>
                        <TableHead>Receipt ID</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Shop</TableHead>
                        <TableHead>Total Amount</TableHead>
                        <TableHead>Paid Amount</TableHead>
                        <TableHead>Balance</TableHead>
                        <TableHead>Payment Status</TableHead>
                        <TableHead>Order Status</TableHead>
                        <TableHead>Payment Method</TableHead>
                        <TableHead>Attendee</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {currentOrders.map((order) => (
                        <TableRow key={order.id} className="hover:bg-muted/50">
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              {order.paymentStatus === "partial" && (
                                <AlertTriangle className="h-4 w-4 text-yellow-500" />
                              )}
                              {order.receiptId}
                            </div>
                          </TableCell>
                          <TableCell>{order.customerName}</TableCell>
                          <TableCell>{order.customerPhone || "N/A"}</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div className="font-medium">{order.shop?.name || "Online"}</div>
                              <div className="text-muted-foreground">{order.shop?.location || ""}</div>
                            </div>
                          </TableCell>
                          <TableCell className="font-semibold">{formatCurrency(order.totalAmount)}</TableCell>
                          <TableCell className="text-green-600 font-medium">
                            {formatCurrency(order.paidAmount || order.totalAmount)}
                          </TableCell>
                          <TableCell
                            className={`font-medium ${(order.balanceAmount || 0) > 0 ? "text-red-600" : "text-muted-foreground"}`}
                          >
                            {formatCurrency(order.balanceAmount || 0)}
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              {getPaymentStatusBadge(order.paymentStatus)}
                              {order.paymentStatus === "partial" && (
                                <div className="w-full">
                                  <Progress
                                    value={((order.paidAmount || 0) / order.totalAmount) * 100}
                                    className="h-2"
                                  />
                                  <div className="text-xs text-muted-foreground mt-1">
                                    {formatCurrency(order.balanceAmount || 0)} remaining
                                  </div>
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{getStatusBadge(order.status)}</TableCell>
                          <TableCell>
                            {order.paymentMethod ? (
                              <Badge variant="outline" className="capitalize">
                                {order.paymentMethod.replace("_", " ")}
                              </Badge>
                            ) : (
                              "N/A"
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div className="font-medium">{order.attendee?.fullName || "Online"}</div>
                              <div className="text-muted-foreground">{order.attendee?.username || ""}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatDate(order.createdAt)}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                </DialogTrigger>
                              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                                <DialogHeader>
                                  <DialogTitle>Order Details - {order.receiptId}</DialogTitle>
                                  <DialogDescription>Complete order information and payment history</DialogDescription>
                                </DialogHeader>
                                <div className="space-y-6">
                                  {/* Customer Information */}
                                  <div className="space-y-3">
                                    <h3 className="text-lg font-semibold">Customer Information</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <div className="flex items-center space-x-2">
                                        <User className="h-4 w-4 text-muted-foreground" />
                                        <span className="font-medium">{order.customerName}</span>
                                      </div>
                                      {order.customerPhone && (
                                        <div className="flex items-center space-x-2">
                                          <Phone className="h-4 w-4 text-muted-foreground" />
                                          <span>{order.customerPhone}</span>
                                        </div>
                                      )}
                                      <div className="flex items-center space-x-2">
                                        <Calendar className="h-4 w-4 text-muted-foreground" />
                                        <span>{formatDate(order.createdAt)}</span>
                                      </div>
                                      {order.paymentMethod && (
                                        <div className="flex items-center space-x-2">
                                          <CreditCard className="h-4 w-4 text-muted-foreground" />
                                          <Badge variant="outline">
                                            {order.paymentMethod.replace("_", " ").toUpperCase()}
                                          </Badge>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Order Items */}
                                  <div className="space-y-3">
                                    <h3 className="text-lg font-semibold">Order Items</h3>
                                    <div className="space-y-2">
                                      {order.products?.map((product, index) => (
                                        <div
                                          key={index}
                                          className="flex items-center justify-between p-3 bg-muted rounded-lg"
                                        >
                                          <div className="flex items-center space-x-3">
                                            {product.image && (
                                              <img
                                                src={product.image || "/logo.png"}
                                                alt={product.name}
                                                className="w-12 h-12 object-cover rounded"
                                                onError={(e) => {
                                                  e.currentTarget.onerror = null
                                                  e.currentTarget.src = "/logo.png"
                                                }}
                                              />
                                            )}
                                            <div>
                                              <p className="font-medium">{product.name}</p>
                                              <p className="text-sm text-muted-foreground">
                                                {typeof product.category === 'object' ? product.category?.name : product.category}
                                              </p>
                                              <p className="text-sm text-muted-foreground">Qty: {product.quantity}</p>
                                            </div>
                                          </div>
                                          <div className="text-right">
                                            <p className="font-semibold">{formatCurrency(product.price)}</p>
                                            <p className="text-sm text-muted-foreground">
                                              Total: {formatCurrency(product.price * product.quantity)}
                                            </p>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>

                                  {/* Payment Summary */}
                                  <div className="bg-muted p-4 rounded-lg">
                                    <h4 className="font-semibold mb-2">Payment Summary</h4>
                                    <div className="space-y-2 text-sm">
                                      <div className="flex justify-between">
                                        <span>Total Amount:</span>
                                        <span className="font-medium">{formatCurrency(order.totalAmount)}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>Paid Amount:</span>
                                        <span className="font-medium text-green-600">
                                          {formatCurrency(order.paidAmount || order.totalAmount)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between border-t pt-2">
                                        <span>Outstanding Balance:</span>
                                        <span className="font-medium text-orange-600">
                                          {formatCurrency(order.balanceAmount || 0)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>Payment Status:</span>
                                        {getPaymentStatusBadge(order.paymentStatus)}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Staff Information */}
                                  <div className="space-y-3">
                                    <h3 className="text-lg font-semibold">Staff Information</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <div>
                                        <p className="text-sm text-muted-foreground">Sales Attendee</p>
                                        <p className="font-medium">{order.attendee?.fullName || "Not assigned"}</p>
                                      </div>
                                      {order.receptionist && (
                                        <div>
                                          <p className="text-sm text-muted-foreground">Receptionist</p>
                                          <p className="font-medium">{order.receptionist.fullName}</p>
                                        </div>
                                      )}
                                      {order.packager && (
                                        <div>
                                          <p className="text-sm text-muted-foreground">Packager</p>
                                          <p className="font-medium">{order.packager.fullName}</p>
                                        </div>
                                      )}
                                      {order.storekeeper && (
                                        <div>
                                          <p className="text-sm text-muted-foreground">Storekeeper</p>
                                          <p className="font-medium">{order.storekeeper.fullName}</p>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </DialogContent>
                              </Dialog>
                              <ReceiptGenerator
                                order={order}
                                currentUser={currentUser}
                                trigger={
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    title="Download Receipt"
                                  >
                                    <Download className="h-4 w-4" />
                                  </Button>
                                }
                              />
                              {/* CEO-only order editing */}
                              {currentRole === "CEO" && (
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      title="Edit Order (CEO Only)"
                                    >
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent className="max-w-md">
                                    <DialogHeader>
                                      <DialogTitle>Edit Order - {order.receiptId}</DialogTitle>
                                      <DialogDescription>
                                        CEO-only order management
                                      </DialogDescription>
                                    </DialogHeader>
                                    <CEOOrderEditor
                                      order={order}
                                      onUpdateOrder={onUpdateOrder}
                                      currentUser={currentUser}
                                    />
                                  </DialogContent>
                                </Dialog>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    </Table>
                  </div>
                </div>
              ) : (
                /* Workflow View */
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {filteredOrders.map((order) => (
                    <OrderWorkflow key={order.id} order={order} />
                  ))}
                </div>
              )}

              {filteredOrders.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold">No Orders Found</h3>
                  <p>Try adjusting your search or filter criteria.</p>
                </div>
              )}

              {/* Orders Pagination Controls */}
              {/* Debug: Orders count: {isServerSideOrders ? ordersTotalCount : filteredOrders.length}, Total pages: {totalOrderPages} */}
              {(isServerSideOrders ? ordersTotalCount > 0 : filteredOrders.length > 0) && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 pt-4 border-t">
                  {/* Page Size Selector */}
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600">Show:</span>
                    <Select 
                      value={isServerSideOrders ? ordersPageSize.toString() : orderPageSize.toString()} 
                      onValueChange={(value) => {
                        if (isServerSideOrders && onOrdersPageSizeChange) {
                          onOrdersPageSizeChange(Number(value))
                        } else {
                          setOrderPageSize(Number(value))
                        }
                      }}
                    >
                      <SelectTrigger className="w-20">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5</SelectItem>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="20">20</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                      </SelectContent>
                    </Select>
                    <span className="text-sm text-gray-600">per page</span>
                  </div>

                  {/* Pagination Info */}
                  <div className="text-sm text-gray-600">
                    Showing {currentOrders.length} of {isServerSideOrders ? ordersTotalCount : filteredOrders.length} orders 
                    (Page {isServerSideOrders ? ordersCurrentPage : currentOrderPage} of {totalOrderPages})
                  </div>

                  {/* Pagination Buttons */}
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOrderPageChange(1)}
                      disabled={(isServerSideOrders ? ordersCurrentPage : currentOrderPage) === 1}
                    >
                      <ChevronLeft className="h-4 w-4 mr-1" />
                      First
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOrderPageChange((isServerSideOrders ? ordersCurrentPage : currentOrderPage) - 1)}
                      disabled={(isServerSideOrders ? ordersCurrentPage : currentOrderPage) === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>

                    {/* Page Numbers */}
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(5, totalOrderPages) }, (_, i) => {
                        let pageNum
                        if (totalOrderPages <= 5) {
                          pageNum = i + 1
                        } else if (currentOrderPage <= 3) {
                          pageNum = i + 1
                        } else if (currentOrderPage >= totalOrderPages - 2) {
                          pageNum = totalOrderPages - 4 + i
                        } else {
                          pageNum = currentOrderPage - 2 + i
                        }

                        return (
                          <Button
                            key={pageNum}
                            variant={(isServerSideOrders ? ordersCurrentPage : currentOrderPage) === pageNum ? "default" : "outline"}
                            size="sm"
                            onClick={() => handleOrderPageChange(pageNum)}
                            className="w-8 h-8 p-0"
                          >
                            {pageNum}
                          </Button>
                        )
                      })}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOrderPageChange((isServerSideOrders ? ordersCurrentPage : currentOrderPage) + 1)}
                      disabled={(isServerSideOrders ? ordersCurrentPage : currentOrderPage) === totalOrderPages}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOrderPageChange(totalOrderPages)}
                      disabled={(isServerSideOrders ? ordersCurrentPage : currentOrderPage) === totalOrderPages}
                    >
                      Last
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="products" className="space-y-4 md:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold break-words">Product Management</h3>
              <p className="text-sm md:text-base text-muted-foreground break-words">Manage warehouse products and categories</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {/* Export Buttons */}
              <Button onClick={exportShopProductAssignments} variant="outline" size="sm" className="text-xs sm:text-sm">
                <Download className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">Export </span>Shop Assignments
              </Button>
              <Button onClick={exportWarehouseProducts} variant="outline" size="sm" className="text-xs sm:text-sm">
                <Download className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">Export </span>Warehouse
              </Button>
              <Button onClick={exportAllProductAssignments} variant="outline" size="sm" className="text-xs sm:text-sm">
                <Download className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">Export </span>All Assignments
              </Button>

              {/* Management Buttons */}
              <Button onClick={() => setOpenCreateCategory(true)} variant="outline" size="sm" className="text-xs sm:text-sm">
                <Tag className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">Add </span>Category
              </Button>
              <Button onClick={() => setOpenBulkUpload(true)} variant="outline" size="sm" className="text-xs sm:text-sm">
                <Upload className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">Bulk </span>Upload
              </Button>
              <Button onClick={() => setOpenCreateProduct(true)} size="sm" className="text-xs sm:text-sm">
                <Plus className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">Add </span>Product
              </Button>
            </div>
          </div>

          {/* Product Statistics */}
          <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
            <Card>
              <CardContent className="p-3 sm:p-4">
                <div className="text-center">
                  <div className="text-lg sm:text-xl md:text-2xl font-bold text-blue-600">
                    {dashboardStats?.totalProducts || products.length}
                  </div>
                  <div className="text-xs sm:text-sm text-gray-600">Total Products</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 sm:p-4">
                <div className="text-center">
                  <div className="text-lg sm:text-xl md:text-2xl font-bold text-green-600">
                    {dashboardStats?.categories || categories.length}
                  </div>
                  <div className="text-xs sm:text-sm text-gray-600">Categories</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 sm:p-4">
                <div className="text-center">
                  <div className="text-lg sm:text-xl md:text-2xl font-bold text-orange-600">
                    {dashboardStats?.totalStock || products.reduce((sum, p) => sum + p.totalStock, 0)}
                  </div>
                  <div className="text-xs sm:text-sm text-gray-600">Total Stock</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 sm:p-4">
                <div className="text-center">
                  <div className="text-lg sm:text-xl md:text-2xl font-bold text-purple-600">
                    {dashboardStats?.warehouses || warehouses.length}
                  </div>
                  <div className="text-xs sm:text-sm text-gray-600">Warehouses</div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Product Filters */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <CardTitle className="text-lg sm:text-xl break-words">Products ({dashboardStats?.totalProducts || totalProducts || filteredProducts.length})</CardTitle>
                <Button onClick={handleExportProducts} variant="outline" size="sm" className="text-xs sm:text-sm">
                  <Download className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                  Export
                </Button>
              </div>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-4 sm:mb-6">
                <div className="flex-1 min-w-0">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search products..."
                      value={productSearchLocal}
                      onChange={(e) => setProductSearchLocal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setProductSearchTerm(productSearchLocal)
                          fetchProducts(1, productPageSize)
                        }
                      }}
                      className="pl-7 sm:pl-8 text-sm"
                    />
                  </div>
                </div>
                <Select value={warehouseFilter} onValueChange={setWarehouseFilter}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Warehouses</SelectItem>
                    {warehouses.map((warehouse) => (
                      <SelectItem key={warehouse.id} value={warehouse.id}>
                        {warehouse.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Products Grid */}
              <div>
                {loadingProducts && filteredProducts.length === 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: productPageSize }).map((_, idx) => (
                    <Card key={idx} className="border-2 border-gray-200 overflow-hidden animate-pulse">
                      <div className="aspect-video bg-gray-200" />
                      <CardHeader className="pb-3">
                        <div className="h-4 bg-gray-200 rounded w-2/3 mb-2" />
                        <div className="flex gap-2">
                          <div className="h-5 bg-gray-200 rounded w-20" />
                          <div className="h-5 bg-gray-200 rounded w-24" />
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 space-y-2">
                        <div className="h-3 bg-gray-200 rounded w-full" />
                        <div className="flex justify-between items-center">
                          <div className="h-4 bg-gray-200 rounded w-24" />
                          <div className="h-4 bg-gray-200 rounded w-20" />
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2" />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredProducts.map((product) => (
                    <Card key={product.id} className="border-2 border-gray-200 overflow-hidden">
                      <div className="aspect-video relative bg-gray-100">
                        <img
                          src={product.image || "/logo.png"}
                          alt={product.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.onerror = null
                            e.currentTarget.src = "/logo.png"
                          }}
                        />
                      </div>
                      <CardHeader className="pb-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <CardTitle className="text-lg text-gray-800">{product.name}</CardTitle>
                            <div className="flex gap-2 mt-1">
                              <Badge variant="outline">
                                <Tag className="h-3 w-3 mr-1" />
                                {product.category}
                              </Badge>
                              <Badge variant="outline">
                                <Warehouse className="h-3 w-3 mr-1" />
                                {product.warehouse?.name || "Unknown"}
                              </Badge>
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                              onClick={() => handleEditProduct(product)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700 hover:bg-red-50">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 space-y-2">
                        <p className="text-sm text-gray-600">{product.description}</p>
                        <div className="flex justify-between items-center">
                          <span className="text-lg font-bold text-green-600">₦{product.price.toLocaleString()}</span>
                          <div className="text-sm text-gray-500">
                            Stock: {product.availableStock}/{product.totalStock}
                          </div>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-green-500 h-2 rounded-full"
                            style={{ width: `${(product.availableStock / product.totalStock) * 100}%` }}
                          ></div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
              </div>

              {/* Pagination Controls */}
              {totalProducts > 0 && (
                <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-sm text-muted-foreground">
                    Showing {(currentProductPage - 1) * productPageSize + 1}
                    -{Math.min(currentProductPage * productPageSize, totalProducts)} of {totalProducts}
                  </div>
                  <div className="flex items-center gap-2">
                    {loadingProducts && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Rows per page</span>
                      <Select value={String(productPageSize)} onValueChange={(v) => setProductPageSize(parseInt(v))}>
                        <SelectTrigger className="w-[90px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="6">6</SelectItem>
                          <SelectItem value="12">12</SelectItem>
                          <SelectItem value="24">24</SelectItem>
                          <SelectItem value="48">48</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={currentProductPage === 1 || loadingProducts}
                        onClick={() => fetchProducts(Math.max(1, currentProductPage - 1), productPageSize)}
                        className="px-2"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <div className="text-sm mx-2">Page {currentProductPage} of {totalProductPages}</div>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={currentProductPage >= totalProductPages || loadingProducts}
                        onClick={() => fetchProducts(Math.min(totalProductPages, currentProductPage + 1), productPageSize)}
                        className="px-2"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {totalProducts === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold">No Products Found</h3>
                  <p>Try adjusting your search or filter criteria.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assignments">
          <ProductAssignmentManager
            currentUser={currentUser}
            onLogActivity={onLogActivity}
          />
        </TabsContent>

        <TabsContent value="users">
          <UserManagement
            users={[]}
            shops={[]}
            warehouses={warehouses}
            currentUser={currentUser}
            onAddUser={handleAddUser}
            onUpdateUser={handleUpdateUser}
          />
        </TabsContent>

        <TabsContent value="shops">
          <ShopManagement
            shops={[]}
            users={[]}
            currentUser={currentUser}
            onAddShop={async () => {}}
            onUpdateShop={() => {}}
          />
        </TabsContent>

        <TabsContent value="warehouse">
          <WarehouseManagement
            warehouses={warehouses}
            users={[]}
            currentUser={currentUser}
            onAddWarehouse={() => {}}
            onUpdateWarehouse={handleUpdateWarehouse}
          />
        </TabsContent>

        <TabsContent value="reports">
          <ReportsInterface
            shops={[]}
            warehouses={warehouses}
            orders={orders}
            currentUser={currentUser}
          />
        </TabsContent>

        <TabsContent value="approvals" className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-semibold">Pending Approvals</h3>
            <Badge variant="outline">{pendingChanges.filter((c) => c.status === "pending").length} pending</Badge>
          </div>

          {pendingChanges.filter((c) => c.status === "pending").length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-muted-foreground">No Pending Approvals</h3>
                <p className="text-muted-foreground">All changes have been reviewed.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {pendingChanges
                .filter((change) => change.status === "pending")
                .map((change) => (
                  <Card key={change.id} className="border-2 border-orange-200 dark:border-orange-800">
                    <CardHeader className="bg-orange-50 dark:bg-orange-950">
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-lg text-orange-800 dark:text-orange-200">
                          {getChangeTypeText(change.type)}
                        </CardTitle>
                        <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">
                          <AlertTriangle className="h-4 w-4 mr-1" />
                          Pending Review
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        <strong>Submitted by:</strong> {change.submittedBy}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        <strong>Date:</strong> {change.submittedAt.toLocaleDateString()}
                      </div>
                    </CardHeader>

                    <CardContent className="p-6 space-y-4">
                      <div>
                        <h4 className="font-semibold mb-2">Change Description:</h4>
                        <p className="text-sm text-muted-foreground">{getChangeDescription(change)}</p>
                      </div>

                      {change.type.includes("edit") && change.newItem && (
                        <div className="bg-blue-50 dark:bg-blue-950 p-3 rounded-lg">
                          <h4 className="font-semibold text-blue-800 dark:text-blue-200 mb-2">Proposed Changes:</h4>
                          <div className="space-y-1 text-sm">
                            <div>
                              <strong>Name:</strong> {change.originalItem?.name} → {change.newItem?.name}
                            </div>
                            {change.newItem?.description && (
                              <div>
                                <strong>Description:</strong> {change.originalItem?.description} →{" "}
                                {change.newItem?.description}
                              </div>
                            )}
                            {change.newItem?.price && (
                              <div>
                                <strong>Price:</strong> {formatCurrency(change.originalItem?.price || 0)} →{" "}
                                {formatCurrency(change.newItem?.price)}
                              </div>
                            )}
                            {change.newItem?.totalStock && (
                              <div>
                                <strong>Stock:</strong> {change.originalItem?.totalStock} → {change.newItem?.totalStock}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="flex gap-2">
                        <Button
                          onClick={() => handleApproveChange(change.id)}
                          className="flex-1 bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Approve
                        </Button>
                        <Button
                          onClick={() => handleRejectChange(change.id)}
                          variant="outline"
                          className="flex-1 text-red-600 border-red-200 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-950"
                        >
                          <XCircle className="h-4 w-4 mr-2" />
                          Reject
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>
          )}

          {/* Show recent approved/rejected changes */}
          {pendingChanges.filter((c) => c.status !== "pending").length > 0 && (
            <div className="mt-8">
              <h4 className="text-lg font-semibold mb-4">Recent Decisions</h4>
              <div className="space-y-2">
                {pendingChanges
                  .filter((change) => change.status !== "pending")
                  .slice(0, 5)
                  .map((change) => (
                    <div key={change.id} className="flex items-center justify-between p-3 bg-muted rounded">
                      <span className="text-sm">{getChangeDescription(change)}</span>
                      <Badge variant={change.status === "approved" ? "default" : "secondary"}>{change.status}</Badge>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Product Dialog */}
      <Dialog open={openCreateProduct} onOpenChange={setOpenCreateProduct}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New Product</DialogTitle>
            <DialogDescription>Add a new product to the warehouse inventory</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="productName">Product Name *</Label>
                <Input
                  id="productName"
                  value={newProduct.name}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Luxury Sofa Set"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="productPrice">Price (₦) *</Label>
                <Input
                  id="productPrice"
                  type="number"
                  value={newProduct.price}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, price: e.target.value }))}
                  placeholder="e.g., 250000"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="productCategory">Category *</Label>
                <Select
                  value={newProduct.categoryId}
                  onValueChange={(value) => setNewProduct((prev) => ({ ...prev, categoryId: value }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select Category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="productWarehouse">Warehouse *</Label>
                <Select
                  value={newProduct.warehouseId}
                  onValueChange={(value) => setNewProduct((prev) => ({ ...prev, warehouseId: value }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select Warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((warehouse) => (
                      <SelectItem key={warehouse.id} value={warehouse.id}>
                        {warehouse.name} - {warehouse.location}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="productStock">Total Stock *</Label>
                <Input
                  id="productStock"
                  type="number"
                  value={newProduct.totalStock}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, totalStock: e.target.value }))}
                  placeholder="e.g., 15"
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="productDescription">Description</Label>
              <Textarea
                id="productDescription"
                value={newProduct.description}
                onChange={(e) => setNewProduct((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Detailed product description"
                className="mt-1"
                rows={3}
              />
            </div>

            <div>
              <Label htmlFor="productImage">Upload Image</Label>
              <Input
                type="file"
                id="productImage"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) handleUploadImage(file)
                }}
                className="mt-1"
                accept="image/*"
              />
            </div>

            {newProduct.image && (
              <div className="mt-4">
                <img
                  src={newProduct.image || "/placeholder.svg"}
                  alt={newProduct.name}
                  className="rounded-lg border h-32 w-32 object-cover"
                />
              </div>
            )}

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setOpenCreateProduct(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddProduct} className="bg-blue-600 hover:bg-blue-700">
                <Plus className="h-4 w-4 mr-2" />
                Create Product
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Product Dialog */}
      <Dialog open={openEditProduct} onOpenChange={setOpenEditProduct}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Edit Product
              {getModifiedFieldsCount() > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {getModifiedFieldsCount()} field{getModifiedFieldsCount() !== 1 ? 's' : ''} modified
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              Update product information. Modified fields are highlighted with a blue border.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="editProductName" className="flex items-center gap-2">
                  Product Name *
                  {isFieldModified('name') && (
                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                      Modified
                    </Badge>
                  )}
                </Label>
                <Input
                  id="editProductName"
                  value={newProduct.name}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Luxury Sofa Set"
                  className={`mt-1 ${isFieldModified('name') ? 'border-blue-400 ring-1 ring-blue-200' : ''}`}
                />
              </div>
              <div>
                <Label htmlFor="editProductPrice" className="flex items-center gap-2">
                  Price (₦) *
                  {isFieldModified('price') && (
                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                      Modified
                    </Badge>
                  )}
                </Label>
                <Input
                  id="editProductPrice"
                  type="number"
                  value={newProduct.price}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, price: e.target.value }))}
                  placeholder="e.g., 150000"
                  className={`mt-1 ${isFieldModified('price') ? 'border-blue-400 ring-1 ring-blue-200' : ''}`}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="editProductDescription" className="flex items-center gap-2">
                Description
                {isFieldModified('description') && (
                  <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                    Modified
                  </Badge>
                )}
              </Label>
              <Textarea
                id="editProductDescription"
                value={newProduct.description}
                onChange={(e) => setNewProduct((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Detailed product description"
                className={`mt-1 ${isFieldModified('description') ? 'border-blue-400 ring-1 ring-blue-200' : ''}`}
                rows={3}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="editProductCategory" className="flex items-center gap-2">
                  Category *
                  {isFieldModified('categoryId') && (
                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                      Modified
                    </Badge>
                  )}
                </Label>
                <Select value={newProduct.categoryId} onValueChange={(value) => setNewProduct((prev) => ({ ...prev, categoryId: value }))}>
                  <SelectTrigger className={`mt-1 ${isFieldModified('categoryId') ? 'border-blue-400 ring-1 ring-blue-200' : ''}`}>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="editProductStock" className="flex items-center gap-2">
                  Total Stock *
                  {isFieldModified('totalStock') && (
                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                      Modified
                    </Badge>
                  )}
                </Label>
                <Input
                  id="editProductStock"
                  type="number"
                  value={newProduct.totalStock}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, totalStock: e.target.value }))}
                  placeholder="e.g., 50"
                  className={`mt-1 ${isFieldModified('totalStock') ? 'border-blue-400 ring-1 ring-blue-200' : ''}`}
                />
              </div>
              <div>
                <Label htmlFor="editProductWarehouse" className="flex items-center gap-2">
                  Warehouse *
                  {isFieldModified('warehouseId') && (
                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                      Modified
                    </Badge>
                  )}
                </Label>
                <Select value={newProduct.warehouseId} onValueChange={(value) => setNewProduct((prev) => ({ ...prev, warehouseId: value }))}>
                  <SelectTrigger className={`mt-1 ${isFieldModified('warehouseId') ? 'border-blue-400 ring-1 ring-blue-200' : ''}`}>
                    <SelectValue placeholder="Select warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((warehouse) => (
                      <SelectItem key={warehouse.id} value={warehouse.id}>
                        {warehouse.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <Label htmlFor="editProductImageUrl" className="flex items-center gap-2">
                  Product Image URL
                  {isFieldModified('image') && (
                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                      Modified
                    </Badge>
                  )}
                </Label>
                <Input
                  id="editProductImageUrl"
                  value={newProduct.image}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, image: e.target.value }))}
                  placeholder="https://example.com/image.jpg"
                  className={`mt-1 ${isFieldModified('image') ? 'border-blue-400 ring-1 ring-blue-200' : ''}`}
                />
              </div>

              <div className="text-center text-gray-500">
                <span>OR</span>
              </div>

              <div>
                <Label htmlFor="editProductImageFile">Upload New Image</Label>
                <Input
                  type="file"
                  id="editProductImageFile"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleUploadImage(file)
                  }}
                  className="mt-1"
                  accept="image/*"
                />
              </div>

              {newProduct.image && (
                <div className="mt-4">
                  <Label>Current Image Preview</Label>
                  <div className="mt-2 flex items-start gap-3">
                    <img
                      src={newProduct.image || "/placeholder.svg"}
                      alt="Product preview"
                      className="rounded-lg border h-32 w-32 object-cover"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setNewProduct((prev) => ({ ...prev, image: "" }))}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      Remove Image
                    </Button>
                  </div>
                </div>
              )}
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setOpenEditProduct(false)}>
                Cancel
              </Button>
              <Button onClick={handleUpdateProduct} className="bg-blue-600 hover:bg-blue-700">
                <Edit className="h-4 w-4 mr-2" />
                Update Product
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Category Dialog */}
      <Dialog open={openCreateCategory} onOpenChange={setOpenCreateCategory}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Category</DialogTitle>
            <DialogDescription>Add a new product category</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="categoryName">Category Name *</Label>
              <Input
                id="categoryName"
                value={newCategory.name}
                onChange={(e) => setNewCategory((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Living Room, Bedroom"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="categoryDescription">Description</Label>
              <Textarea
                id="categoryDescription"
                value={newCategory.description}
                onChange={(e) => setNewCategory((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Brief description of category"
                className="mt-1"
                rows={3}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setOpenCreateCategory(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddCategory} className="bg-green-600 hover:bg-green-700">
                <Tag className="h-4 w-4 mr-2" />
                Create Category
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bulk Upload Dialog */}
      <Dialog open={openBulkUpload} onOpenChange={setOpenBulkUpload}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk Product Upload</DialogTitle>
            <DialogDescription>Upload multiple products using CSV or Excel file</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
              <h4 className="font-semibold text-blue-800 dark:text-blue-200 mb-2">File Format Requirements:</h4>
              <div className="text-sm text-blue-700 dark:text-blue-300 space-y-1">
                <p>• CSV or Excel (.xlsx) format</p>
                <p>• Required columns: name, price, categoryId, warehouseId, totalStock, availableStock</p>
                <p>• Optional columns: description, image</p>
                <p>• First row should contain column headers</p>
                <p>• availableStock should be ≤ totalStock</p>
              </div>
              <div className="mt-3 pt-3 border-t border-blue-200 dark:border-blue-800">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadTemplate}
                  className="text-blue-700 border-blue-300 hover:bg-blue-100"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download CSV Template
                </Button>
              </div> */}
            </div>

            {/* Warehouse IDs Reference */}
            <div className="bg-green-50 dark:bg-green-950 p-4 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-semibold text-green-800 dark:text-green-200">Available Warehouse IDs ({warehouses.length})</h4>
                {/* <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const allIds = warehouses.map(w => w.id).join(', ')
                    handleCopyToClipboard(allIds, "All Warehouse IDs")
                  }}
                  className="text-green-700 border-green-300 hover:bg-green-100"
                >
                  <Copy className="h-3 w-3 mr-1" />
                  Copy All
                </Button> */}
              </div>

              {/* {warehouses.length > 5 && (
                <div className="mb-3">
                  <Input
                    placeholder="Search warehouses..."
                    value={warehouseSearchTerm}
                    onChange={(e) => setWarehouseSearchTerm(e.target.value)}
                    className="text-sm"
                  />
                </div>
              )} */}

              <div className="space-y-1 max-h-40 overflow-y-auto">
                {/* {warehouses
                  .filter(warehouse =>
                    warehouse.name.toLowerCase().includes(warehouseSearchTerm.toLowerCase()) ||
                    warehouse.location.toLowerCase().includes(warehouseSearchTerm.toLowerCase()) ||
                    warehouse.id.toLowerCase().includes(warehouseSearchTerm.toLowerCase())
                  )
                  .map((warehouse) => (
                    <div key={warehouse.id} className="flex items-center justify-between bg-white dark:bg-gray-800 p-2 rounded border hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{warehouse.name}</div>
                        <div className="text-xs text-gray-500 truncate">{warehouse.location}</div>
                      </div>
                      <div className="flex items-center gap-1 ml-2">
                        <code className="text-xs bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded font-mono max-w-24 truncate">
                          {warehouse.id}
                        </code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopyToClipboard(warehouse.id, `${warehouse.name} ID`)}
                          className="h-6 w-6 p-0 text-green-600 hover:text-green-700 hover:bg-green-100 flex-shrink-0"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))} */}
                {/* {warehouses.filter(warehouse =>
                  warehouse.name.toLowerCase().includes(warehouseSearchTerm.toLowerCase()) ||
                  warehouse.location.toLowerCase().includes(warehouseSearchTerm.toLowerCase()) ||
                  warehouse.id.toLowerCase().includes(warehouseSearchTerm.toLowerCase())
                ).length === 0 && warehouseSearchTerm && (
                  <div className="text-center py-4 text-gray-500 text-sm">
                    No warehouses found matching "{warehouseSearchTerm}"
                  </div>
                )} */}
              {/* </div> */}
            </div>

            {/* Category IDs Reference */}
            <div className="bg-purple-50 dark:bg-purple-950 p-4 rounded-lg">
              {/* <div className="flex items-center justify-between mb-3">
                <h4 className="font-semibold text-purple-800 dark:text-purple-200">Available Category IDs ({categories.length})</h4>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const allIds = categories.map(c => c.id).join(', ')
                    handleCopyToClipboard(allIds, "All Category IDs")
                  }}
                  className="text-purple-700 border-purple-300 hover:bg-purple-100"
                >
                  <Copy className="h-3 w-3 mr-1" />
                  Copy All
                </Button>
              </div>

              {categories.length > 5 && (
                <div className="mb-3">
                  <Input
                    placeholder="Search categories..."
                    value={categorySearchTerm}
                    onChange={(e) => setCategorySearchTerm(e.target.value)}
                    className="text-sm"
                  />
                </div>
              )}

              <div className="space-y-1 max-h-40 overflow-y-auto">
                {categories
                  .filter(category =>
                    category.name.toLowerCase().includes(categorySearchTerm.toLowerCase()) ||
                    category.description.toLowerCase().includes(categorySearchTerm.toLowerCase()) ||
                    category.id.toLowerCase().includes(categorySearchTerm.toLowerCase())
                  )
                  .map((category) => (
                    <div key={category.id} className="flex items-center justify-between bg-white dark:bg-gray-800 p-2 rounded border hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{category.name}</div>
                        <div className="text-xs text-gray-500 truncate">{category.description}</div>
                      </div>
                      <div className="flex items-center gap-1 ml-2">
                        <code className="text-xs bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded font-mono max-w-24 truncate">
                          {category.id}
                        </code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopyToClipboard(category.id, `${category.name} ID`)}
                          className="h-6 w-6 p-0 text-purple-600 hover:text-purple-700 hover:bg-purple-100 flex-shrink-0"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                {categories.filter(category =>
                  category.name.toLowerCase().includes(categorySearchTerm.toLowerCase()) ||
                  category.description.toLowerCase().includes(categorySearchTerm.toLowerCase()) ||
                  category.id.toLowerCase().includes(categorySearchTerm.toLowerCase())
                ).length === 0 && categorySearchTerm && (
                  <div className="text-center py-4 text-gray-500 text-sm">
                    No categories found matching "{categorySearchTerm}"
                  </div>
                )}
              </div> */}
            </div>

            <FileUpload
              onFileUpload={handleBulkProductUpload}
              acceptedTypes=".csv,.xlsx"
              label="Upload Products File"
              description="Select CSV or Excel file with product data"
            />

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setOpenBulkUpload(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// CEO-only Order Editor Component
const CEOOrderEditor = ({ order, onUpdateOrder, currentUser }: {
  order: Order
  onUpdateOrder: (orderId: string, updates: Partial<Order>) => void
  currentUser: User
}) => {
  const [paymentStatus, setPaymentStatus] = useState(order.paymentStatus)
  const [orderStatus, setOrderStatus] = useState(order.status)
  const [paymentMethod, setPaymentMethod] = useState(order.paymentMethod || "")
  const [paymentAmount, setPaymentAmount] = useState("")
  const [isUpdating, setIsUpdating] = useState(false)

  // Calculate current payment info
  const currentPaidAmount = order.paidAmount || 0
  const totalAmount = order.totalAmount
  const currentBalance = order.balanceAmount || (totalAmount - currentPaidAmount)

  // Determine if amount field should be shown
  const shouldShowAmountField = () => {
    // Show amount field when:
    // 1. Changing TO partial payment status
    // 2. Changing FROM partial TO paid/confirmed (completion payment)
    // 3. Order currently has partial payment and changing to paid/confirmed

    const changingToPartial = paymentStatus === "partial" && order.paymentStatus !== "partial"
    const completingPartialPayment = (paymentStatus === "paid" || paymentStatus === "confirmed") &&
                                   (order.paymentStatus === "partial" || currentBalance > 0)

    return changingToPartial || completingPartialPayment
  }

  const paymentStatuses = [
    { value: "pending", label: "Pending Payment" },
    { value: "partial", label: "Partial Payment" },
    { value: "paid", label: "Fully Paid" },
    { value: "overpaid", label: "Overpaid" },
    { value: "confirmed", label: "Payment Confirmed" },
    { value: "refunded", label: "Refunded" }
  ]

  const orderStatuses = [
    { value: "pending_payment", label: "Pending Payment" },
    { value: "partial_payment", label: "Partial Payment" },
    { value: "paid", label: "Paid" },
    { value: "confirmed", label: "Confirmed" },
    { value: "assigned_packager", label: "Assigned to Packager" },
    { value: "packaging", label: "Packaging" },
    { value: "packaged", label: "Packaged" },
    { value: "ready_for_pickup", label: "Ready for Pickup" },
    { value: "assigned_delivery", label: "Assigned for Delivery" },
    { value: "out_for_delivery", label: "Out for Delivery" },
    { value: "picked_up", label: "Picked Up" },
    { value: "delivered", label: "Delivered" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
    { value: "refunded", label: "Refunded" }
  ]

  const paymentMethods = [
    { value: "cash", label: "Cash" },
    { value: "card", label: "Card" },
    { value: "transfer", label: "Bank Transfer" },
    { value: "pos", label: "POS" },
    { value: "online", label: "Online Payment" }
  ]

  const handleUpdate = async () => {
    setIsUpdating(true)
    try {
      let updates: Partial<Order> = {
        paymentStatus: paymentStatus as Order["paymentStatus"],
        status: orderStatus as Order["status"],
        paymentMethod: paymentMethod as Order["paymentMethod"],
        updatedAt: new Date(),
        updatedBy: currentUser.id
      }

      // Handle payment amount logic
      if (shouldShowAmountField() && paymentAmount) {
        const amount = parseFloat(paymentAmount)

        if (isNaN(amount) || amount <= 0) {
          toast.error("Please enter a valid payment amount")
          return
        }

        if (paymentStatus === "partial") {
          // Adding partial payment
          const newPaidAmount = currentPaidAmount + amount
          const newBalance = totalAmount - newPaidAmount

          if (newPaidAmount > totalAmount) {
            toast.error("Payment amount cannot exceed total order amount")
            return
          }

          updates.paidAmount = newPaidAmount
          updates.balanceAmount = newBalance
        } else if (paymentStatus === "paid" || paymentStatus === "confirmed") {
          // Completing partial payment
          if (amount !== currentBalance) {
            toast.error(`Completion amount must be exactly ₦${currentBalance.toLocaleString()}`)
            return
          }

          updates.paidAmount = totalAmount
          updates.balanceAmount = 0
        }
      } else if (paymentStatus === "paid" || paymentStatus === "confirmed") {
        // Direct status change to paid without amount (for orders not requiring completion)
        if (currentBalance > 0 && !paymentAmount) {
          toast.error("Please enter the completion payment amount")
          return
        }

        // If no balance, mark as fully paid
        if (currentBalance === 0) {
          updates.paidAmount = totalAmount
          updates.balanceAmount = 0
        }
      }

      // 🚀 Build request body with only modified fields
      const requestBody: any = {
        updatedBy: currentUser.id
      }

      // Only include fields that have changed
      if (paymentStatus !== order.paymentStatus) {
        requestBody.paymentStatus = paymentStatus
      }

      if (orderStatus !== order.status) {
        requestBody.status = orderStatus
      }

      if (paymentMethod !== order.paymentMethod) {
        requestBody.paymentMethod = paymentMethod
      }

      // Include payment amounts if they were calculated
      if (updates.paidAmount !== undefined) {
        requestBody.paidAmount = updates.paidAmount
      }

      if (updates.balanceAmount !== undefined) {
        requestBody.balanceAmount = updates.balanceAmount
      }

      // Add payment record if amount was provided
      if (paymentAmount) {
        requestBody.paymentAmount = parseFloat(paymentAmount)
        requestBody.paymentReference = `CEO-UPDATE-${Date.now()}`
        requestBody.notes = `CEO order update: ${paymentStatus === "partial" ? "Added partial payment" : "Completed payment"}`
      }

      // 🚀 Make API call to CEO-specific endpoint
      const response = await fetch(api.orders.ceoUpdate(order.id), {
        method: "PATCH",
        headers: {
          ...getAuthHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || "Failed to update order")
      }

      const result = await response.json()

      // Update the order locally with the response data
      onUpdateOrder(order.id, {
        ...updates,
        // Use backend response data if available
        ...(result.data && {
          paidAmount: result.data.paidAmount,
          balanceAmount: result.data.balanceAmount,
          paymentHistory: result.data.paymentHistory,
        })
      })

      // 🔄 Trigger auto-refresh of orders data
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('refreshOrders'))
        console.log('✅ CEO order update: Dispatched refreshOrders event')
      }

      // Log the activity
      if (onLogActivity) {
        const actionDetails = paymentAmount
          ? `Updated order ${order.receiptId}: ${paymentStatus} payment of ₦${parseFloat(paymentAmount).toLocaleString()}`
          : `Updated order ${order.receiptId}: Status changed to ${paymentStatus}/${orderStatus}`
        onLogActivity("ORDER_UPDATED", actionDetails)
      }

      toast.success("Order updated successfully and data refreshed")
      setPaymentAmount("") // Reset amount field
    } catch (error: any) {
      console.error("Error updating order:", error)
      toast.error(error.message || "Failed to update order")
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
        <div className="flex items-center gap-2 text-yellow-800">
          <AlertTriangle className="h-4 w-4" />
          <span className="text-sm font-medium">CEO Access Only</span>
        </div>
        <p className="text-xs text-yellow-700 mt-1">
          Only CEOs can modify order payment status and order status.
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <Label htmlFor="paymentStatus">Payment Status</Label>
          <Select value={paymentStatus} onValueChange={setPaymentStatus}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {paymentStatuses.map((status) => (
                <SelectItem key={status.value} value={status.value}>
                  {status.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="orderStatus">Order Status</Label>
          <Select value={orderStatus} onValueChange={setOrderStatus}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {orderStatuses.map((status) => (
                <SelectItem key={status.value} value={status.value}>
                  {status.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="paymentMethod">Payment Method</Label>
          <Select value={paymentMethod} onValueChange={setPaymentMethod}>
            <SelectTrigger>
              <SelectValue placeholder="Select payment method" />
            </SelectTrigger>
            <SelectContent>
              {paymentMethods.map((method) => (
                <SelectItem key={method.value} value={method.value}>
                  {method.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Smart Amount Field - Shows when needed */}
        {shouldShowAmountField() && (
          <div className="space-y-2">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <div className="text-sm text-blue-800 mb-2">
                <strong>Payment Information:</strong>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-blue-700">
                <div>Total: ₦{totalAmount.toLocaleString()}</div>
                <div>Paid: ₦{currentPaidAmount.toLocaleString()}</div>
                <div>Balance: ₦{currentBalance.toLocaleString()}</div>
                <div>
                  {paymentStatus === "partial" ? "Adding Payment" : "Completion Payment"}
                </div>
              </div>
            </div>

            <div>
              <Label htmlFor="paymentAmount">
                {paymentStatus === "partial"
                  ? "Payment Amount *"
                  : `Completion Amount * (₦${currentBalance.toLocaleString()})`
                }
              </Label>
              <Input
                id="paymentAmount"
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder={
                  paymentStatus === "partial"
                    ? `Max: ₦${currentBalance.toLocaleString()}`
                    : `Enter ₦${currentBalance.toLocaleString()}`
                }
                max={paymentStatus === "partial" ? currentBalance : currentBalance}
                min="1"
                step="0.01"
              />
              <p className="text-xs text-gray-500 mt-1">
                {paymentStatus === "partial"
                  ? `Enter amount to add as partial payment (max ₦${currentBalance.toLocaleString()})`
                  : `Enter exactly ₦${currentBalance.toLocaleString()} to complete payment`
                }
              </p>
            </div>
          </div>
        )}

        <Button
          onClick={handleUpdate}
          disabled={isUpdating}
          className="w-full"
        >
          {isUpdating ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Updating...
            </>
          ) : (
            <>
              <CheckCircle className="h-4 w-4 mr-2" />
              Update Order
            </>
          )}
        </Button>
      </div>
    </div>
  )
}

export default AdminInterface
