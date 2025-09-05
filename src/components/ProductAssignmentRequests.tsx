import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Package, 
  Plus, 
  Search, 
  Filter, 
  Eye, 
  Check, 
  X, 
  Clock, 
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  FileText
} from "lucide-react"
import { toast } from "sonner"
import { api, getAuthHeaders } from "@/lib/api"
import type { User } from "@/pages/Dashboard"

interface Product {
  id: string
  name: string
  price: number
  totalStock: number
  availableStock: number
}

interface Shop {
  id: string
  name: string
  location: string
}

interface Warehouse {
  id: string
  name: string
  location: string
  description?: string
  isActive: boolean
  _count?: {
    products: number
    users: number
    productAssignments: number
  }
}

interface AssignmentRequest {
  id: string
  quantity: number
  reason: string
  status: "PENDING" | "APPROVED" | "REJECTED"
  requestedAt: string
  reviewedAt?: string
  reviewNotes?: string
  product: Product
  shop: Shop
  warehouse: Warehouse
  requestedByUser: User
  reviewedByUser?: User
}

interface ProductAssignmentRequestsProps {
  currentUser: User
  onLogActivity?: (action: string, details: string) => void
}

const ProductAssignmentRequests = ({ currentUser, onLogActivity }: ProductAssignmentRequestsProps) => {
  // State management
  const [activeTab, setActiveTab] = useState("create")
  const [loading, setLoading] = useState(false)
  
  // Create request state
  const [isCreateRequestOpen, setIsCreateRequestOpen] = useState(false)
  const [managedWarehouses, setManagedWarehouses] = useState<Warehouse[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [shops, setShops] = useState<Shop[]>([])
  const [newRequest, setNewRequest] = useState({
    productId: "",
    shopId: "",
    warehouseId: "",
    quantity: "",
    reason: ""
  })

  // Requests state
  const [requests, setRequests] = useState<AssignmentRequest[]>([])
  const [pendingRequests, setPendingRequests] = useState<AssignmentRequest[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [warehouseFilter, setWarehouseFilter] = useState("all")
  const [shopFilter, setShopFilter] = useState("all")

  // Review modal state
  const [selectedRequest, setSelectedRequest] = useState<AssignmentRequest | null>(null)
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false)
  const [reviewNotes, setReviewNotes] = useState("")
  const [reviewAction, setReviewAction] = useState<"approve" | "reject" | null>(null)

  // Permission checks
  const isWarehouseKeeper = currentUser.role === "WarehouseKeeper"
  const canReviewRequests = ["CEO", "Admin"].includes(currentUser.role)

  // Initialize data
  useEffect(() => {
    if (isWarehouseKeeper) {
      fetchManagedWarehouses()
      setActiveTab("my-requests")
    } else if (canReviewRequests) {
      setActiveTab("pending")
    }
    fetchShops()
  }, [currentUser.role])

  // Fetch data when tab changes
  useEffect(() => {
    if (activeTab === "my-requests" && isWarehouseKeeper) {
      fetchMyRequests()
    } else if (activeTab === "pending" && canReviewRequests) {
      fetchPendingRequests()
    } else if (activeTab === "all" && canReviewRequests) {
      fetchAllRequests()
    }
  }, [activeTab, currentPage, pageSize, warehouseFilter, shopFilter, statusFilter, searchTerm])

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [warehouseFilter, shopFilter, searchTerm])

  // Approve assignment request
  const handleApproveRequest = async (requestId: string) => {
    try {
      setLoading(true)

      const response = await fetch(`${api.base}/product-assignment-requests/${requestId}/approve`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          reviewNotes: "Approved by admin"
        })
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to approve request')
      }

      toast.success("Assignment request approved successfully")

      // Refresh requests based on current tab
      if (activeTab === "pending") {
        fetchPendingRequests()
      } else if (activeTab === "all") {
        fetchAllRequests()
      }

      // Log activity
      if (onLogActivity) {
        onLogActivity(
          "ASSIGNMENT_REQUEST_APPROVED",
          `Approved assignment request ${requestId}`
        )
      }

    } catch (error: any) {
      console.error('Error approving request:', error)
      toast.error(error.message || 'Failed to approve assignment request')
    } finally {
      setLoading(false)
    }
  }

  // Reject assignment request
  const handleRejectRequest = async (requestId: string) => {
    try {
      setLoading(true)

      const response = await fetch(`${api.base}/product-assignment-requests/${requestId}/reject`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          reviewNotes: "Rejected by admin"
        })
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to reject request')
      }

      toast.success("Assignment request rejected")

      // Refresh requests based on current tab
      if (activeTab === "pending") {
        fetchPendingRequests()
      } else if (activeTab === "all") {
        fetchAllRequests()
      }

      // Log activity
      if (onLogActivity) {
        onLogActivity(
          "ASSIGNMENT_REQUEST_REJECTED",
          `Rejected assignment request ${requestId}`
        )
      }

    } catch (error: any) {
      console.error('Error rejecting request:', error)
      toast.error(error.message || 'Failed to reject assignment request')
    } finally {
      setLoading(false)
    }
  }

  // Fetch managed warehouses for WarehouseKeeper
  const fetchManagedWarehouses = async () => {
    try {
      setLoading(true)
      const response = await fetch(`${api.users.list}/${currentUser.id}/managed-warehouses`, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (response.ok) {
        const data = await response.json()
        console.log('📦 ProductAssignmentRequests - Managed warehouses API response:', data)

        // Handle nested response structure: data.data.managedWarehouses
        const nestedData = data.data || data

        if ((data.status || data.success) && nestedData.managedWarehouses) {
          console.log('✅ ProductAssignmentRequests - Setting managed warehouses:', nestedData.managedWarehouses.length)
          setManagedWarehouses(nestedData.managedWarehouses)
        } else {
          console.log('⚠️ ProductAssignmentRequests - No managed warehouses found')
          setManagedWarehouses([])
        }
      }
    } catch (error) {
      console.error('Error fetching managed warehouses:', error)
      toast.error('Failed to fetch managed warehouses')
    } finally {
      setLoading(false)
    }
  }

  // Fetch products for selected warehouse
  const fetchWarehouseProducts = async (warehouseId: string) => {
    try {
      setLoading(true)
      console.log('🏭 Fetching products for warehouse:', warehouseId)

      // Use the correct API endpoint from api.ts
      const primaryEndpoint = api.warehouses.products.byWarehouse(warehouseId)

      // Fallback endpoints in case the primary doesn't work
      const possibleEndpoints = [
        primaryEndpoint,
        `${api.baseURL}/warehouses/${warehouseId}/products`,
        `${api.baseURL}/products?warehouseId=${warehouseId}`,
        `${api.warehouses.list}/${warehouseId}/products`
      ]

      let productsData = []
      let success = false

      for (const endpoint of possibleEndpoints) {
        try {
          console.log('🔍 Trying endpoint:', endpoint)
          const response = await fetch(endpoint, {
            method: 'GET',
            headers: getAuthHeaders(),
          })

          if (response.ok) {
            const data = await response.json()
            console.log('📦 Products API response for', endpoint, ':', data)

            // Handle different response structures
            if (data.status && data.data && data.data.data && Array.isArray(data.data.data)) {
              // Handle triple nested structure: data.data.data (your API response)
              productsData = data.data.data
              success = true
              console.log('✅ Found products using endpoint (triple nested):', endpoint, 'Count:', productsData.length)
              console.log('✅ Warehouse info:', data.data.warehouse)
              console.log('✅ Summary:', data.data.summary)
              break
            } else if (data.status && data.data && Array.isArray(data.data)) {
              // Handle double nested structure: data.data
              productsData = data.data
              success = true
              console.log('✅ Found products using endpoint (double nested):', endpoint, 'Count:', productsData.length)
              break
            } else if (data.success && data.products) {
              // Handle success.products structure
              productsData = Array.isArray(data.products) ? data.products : []
              success = true
              console.log('✅ Found products using endpoint (success.products):', endpoint, 'Count:', productsData.length)
              break
            } else if (data.success && data.data && data.data.products) {
              // Handle success.data.products structure
              productsData = Array.isArray(data.data.products) ? data.data.products : []
              success = true
              console.log('✅ Found products using endpoint (success.data.products):', endpoint, 'Count:', productsData.length)
              break
            } else if (Array.isArray(data)) {
              // Handle direct array response
              productsData = data
              success = true
              console.log('✅ Found products using endpoint (direct array):', endpoint, 'Count:', productsData.length)
              break
            } else {
              console.log('⚠️ Unexpected response structure from:', endpoint)
              console.log('⚠️ Response keys:', Object.keys(data))
              console.log('⚠️ data.status:', data.status)
              console.log('⚠️ data.data type:', typeof data.data)
              console.log('⚠️ data.data.data type:', data.data ? typeof data.data.data : 'N/A')
            }
          } else {
            console.log('❌ Endpoint failed:', endpoint, response.status, response.statusText)
            // Try to read error response
            try {
              const errorData = await response.json()
              console.log('❌ Error response:', errorData)
            } catch (e) {
              console.log('❌ Could not parse error response')
            }
          }
        } catch (endpointError) {
          console.log('❌ Endpoint error:', endpoint, endpointError)
          continue
        }
      }

      if (success) {
        // Ensure products have the required fields
        const validProducts = productsData.filter(product =>
          product &&
          product.id &&
          product.name &&
          typeof product.totalStock === 'number' &&
          typeof product.availableStock === 'number'
        )

        setProducts(validProducts)
        console.log('✅ Successfully set products:', validProducts.length, 'valid out of', productsData.length, 'total')

        if (validProducts.length === 0 && productsData.length > 0) {
          console.log('⚠️ Products found but none have valid structure:', productsData)
          toast.error('Products found but have invalid data structure')
        }
      } else {
        console.log('⚠️ No products found for warehouse:', warehouseId)
        setProducts([])
        toast.error('No products found in this warehouse')
      }

    } catch (error) {
      console.error('❌ Error fetching warehouse products:', error)
      toast.error('Failed to fetch products')
      setProducts([])
    } finally {
      setLoading(false)
    }
  }

  // Fetch shops
  const fetchShops = async () => {
    try {
      const response = await fetch(api.shops.list, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.status && data.data) {
          setShops(data.data)
        }
      }
    } catch (error) {
      console.error('Error fetching shops:', error)
    }
  }

  // Create assignment request
  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!newRequest.productId || !newRequest.shopId || !newRequest.warehouseId || !newRequest.quantity || !newRequest.reason) {
      toast.error("Please fill in all required fields")
      return
    }

    const quantity = parseInt(newRequest.quantity)
    if (quantity <= 0) {
      toast.error("Quantity must be greater than 0")
      return
    }

    const selectedProduct = products.find(p => p.id === newRequest.productId)
    if (selectedProduct && quantity > selectedProduct.availableStock) {
      toast.error(`Quantity cannot exceed available stock (${selectedProduct.availableStock})`)
      return
    }

    try {
      setLoading(true)

      const response = await fetch(`${api.base}/product-assignment-requests`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          productId: newRequest.productId,
          shopId: newRequest.shopId,
          warehouseId: newRequest.warehouseId,
          quantity: quantity,
          reason: newRequest.reason.trim()
        })
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to create request')
      }

      toast.success("Assignment request created successfully. Awaiting admin approval.")

      // Log activity
      if (onLogActivity) {
        const product = products.find(p => p.id === newRequest.productId)
        const shop = shops.find(s => s.id === newRequest.shopId)
        const warehouse = managedWarehouses.find(w => w.id === newRequest.warehouseId)
        onLogActivity(
          "ASSIGNMENT_REQUEST_CREATED",
          `Requested ${quantity} units of ${product?.name} from ${warehouse?.name} to ${shop?.name}`
        )
      }

      // Reset form
      resetForm()

      // Switch to my requests tab to see the new request
      setActiveTab("my-requests")

    } catch (error: any) {
      console.error('Error creating request:', error)
      toast.error(error.message || 'Failed to create assignment request')
    } finally {
      setLoading(false)
    }
  }

  // Reset form
  const resetForm = () => {
    setNewRequest({
      productId: "",
      shopId: "",
      warehouseId: "",
      quantity: "",
      reason: ""
    })
    setProducts([])
  }

  // Fetch my requests (WarehouseKeeper)
  const fetchMyRequests = async () => {
    try {
      setLoading(true)

      const params = new URLSearchParams({
        page: currentPage.toString(),
        size: pageSize.toString()
      })

      const response = await fetch(`${api.base}/product-assignment-requests/my-requests?${params}`, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.data) {
          setRequests(data.data)
          setTotalCount(data.total || 0)
          setTotalPages(data.totalPages || 1)
        }
      }
    } catch (error) {
      console.error('Error fetching my requests:', error)
      toast.error('Failed to fetch requests')
    } finally {
      setLoading(false)
    }
  }

  // Fetch pending requests (Admin/CEO)
  const fetchPendingRequests = async () => {
    try {
      setLoading(true)

      const params = new URLSearchParams({
        page: currentPage.toString(),
        size: pageSize.toString()
      })

      if (warehouseFilter !== "all") {
        params.append("warehouseId", warehouseFilter)
      }
      if (shopFilter !== "all") {
        params.append("shopId", shopFilter)
      }

      const response = await fetch(`${api.base}/product-assignment-requests/pending?${params}`, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.data) {
          setPendingRequests(data.data)
          setTotalCount(data.total || 0)
          setTotalPages(data.totalPages || 1)
        }
      }
    } catch (error) {
      console.error('Error fetching pending requests:', error)
      toast.error('Failed to fetch pending requests')
    } finally {
      setLoading(false)
    }
  }

  // Fetch all requests (Admin/CEO)
  const fetchAllRequests = async () => {
    try {
      setLoading(true)

      const params = new URLSearchParams({
        page: currentPage.toString(),
        size: pageSize.toString()
      })

      if (statusFilter !== "all") {
        params.append("status", statusFilter)
      }
      if (warehouseFilter !== "all") {
        params.append("warehouseId", warehouseFilter)
      }
      if (shopFilter !== "all") {
        params.append("shopId", shopFilter)
      }
      if (searchTerm.trim()) {
        params.append("search", searchTerm.trim())
      }

      const response = await fetch(`${api.base}/product-assignment-requests?${params}`, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.data) {
          setRequests(data.data)
          setTotalCount(data.total || 0)
          setTotalPages(data.totalPages || 1)
        }
      }
    } catch (error) {
      console.error('Error fetching all requests:', error)
      toast.error('Failed to fetch requests')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Product Assignment Requests</h2>
          <p className="text-gray-600">
            {isWarehouseKeeper 
              ? "Request product assignments to shops" 
              : "Review and approve product assignment requests"
            }
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          {isWarehouseKeeper && (
            <TabsTrigger value="my-requests">My Requests</TabsTrigger>
          )}
          {canReviewRequests && (
            <>
              <TabsTrigger value="pending">Pending Requests</TabsTrigger>
              <TabsTrigger value="all">All Requests</TabsTrigger>
            </>
          )}
          {isWarehouseKeeper && (
            <TabsTrigger value="create">Create Request</TabsTrigger>
          )}
        </TabsList>

        {/* My Requests Tab - WarehouseKeeper only */}
        {isWarehouseKeeper && (
          <TabsContent value="my-requests">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>My Assignment Requests</CardTitle>
                    <CardDescription>
                      View and track your product assignment requests
                    </CardDescription>
                  </div>
                  <Button onClick={fetchMyRequests} variant="outline" size="sm">
                    <Search className="h-4 w-4 mr-2" />
                    Refresh
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                    <span className="ml-2 text-gray-600">Loading requests...</span>
                  </div>
                ) : requests.length > 0 ? (
                  <div className="space-y-4">
                    {/* Requests Table */}
                    <div className="border rounded-lg overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Product</TableHead>
                            <TableHead>Shop</TableHead>
                            <TableHead>Warehouse</TableHead>
                            <TableHead>Quantity</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Requested</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {requests.map((request) => (
                            <TableRow key={request.id}>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.product.name}</div>
                                  <div className="text-sm text-gray-500">₦{request.product.price.toLocaleString()}</div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.shop.name}</div>
                                  <div className="text-sm text-gray-500">{request.shop.location}</div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.warehouse.name}</div>
                                  <div className="text-sm text-gray-500">{request.warehouse.location}</div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <span className="font-medium">{request.quantity}</span>
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant={
                                    request.status === "APPROVED" ? "default" :
                                    request.status === "REJECTED" ? "destructive" :
                                    "secondary"
                                  }
                                >
                                  {request.status === "PENDING" && <Clock className="h-3 w-3 mr-1" />}
                                  {request.status === "APPROVED" && <Check className="h-3 w-3 mr-1" />}
                                  {request.status === "REJECTED" && <X className="h-3 w-3 mr-1" />}
                                  {request.status}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="text-sm">
                                  {new Date(request.requestedAt).toLocaleDateString()}
                                </div>
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedRequest(request)
                                    setIsReviewModalOpen(true)
                                  }}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-600">
                          Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalCount)} of {totalCount} requests
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={currentPage === 1}
                          >
                            <ChevronLeft className="h-4 w-4" />
                            Previous
                          </Button>
                          <span className="text-sm">
                            Page {currentPage} of {totalPages}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            disabled={currentPage === totalPages}
                          >
                            Next
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Requests Found</h3>
                    <p className="text-gray-600 mb-4">You haven't created any assignment requests yet.</p>
                    <Button onClick={() => setActiveTab("create")}>
                      <Plus className="h-4 w-4 mr-2" />
                      Create Your First Request
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Pending Requests Tab - Admin/CEO only */}
        {canReviewRequests && (
          <TabsContent value="pending">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Pending Requests</CardTitle>
                    <CardDescription>
                      Review and approve product assignment requests
                    </CardDescription>
                  </div>
                  <Button onClick={fetchPendingRequests} variant="outline" size="sm">
                    <Search className="h-4 w-4 mr-2" />
                    Refresh
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {/* Filters */}
                <div className="flex flex-wrap gap-4 mb-6">
                  <div className="flex-1 min-w-64">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <Input
                        placeholder="Search requests..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  <Select value={warehouseFilter} onValueChange={setWarehouseFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filter by warehouse" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Warehouses</SelectItem>
                      {managedWarehouses.map((warehouse) => (
                        <SelectItem key={warehouse.id} value={warehouse.id}>
                          {warehouse.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={shopFilter} onValueChange={setShopFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filter by shop" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Shops</SelectItem>
                      {shops.map((shop) => (
                        <SelectItem key={shop.id} value={shop.id}>
                          {shop.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                    <span className="ml-2 text-gray-600">Loading pending requests...</span>
                  </div>
                ) : pendingRequests.length > 0 ? (
                  <div className="space-y-4">
                    {/* Requests Table */}
                    <div className="border rounded-lg overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Product</TableHead>
                            <TableHead>Shop</TableHead>
                            <TableHead>Warehouse</TableHead>
                            <TableHead>Quantity</TableHead>
                            <TableHead>Requested By</TableHead>
                            <TableHead>Requested</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {pendingRequests.map((request) => (
                            <TableRow key={request.id}>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.product.name}</div>
                                  <div className="text-sm text-gray-500">₦{request.product.price.toLocaleString()}</div>
                                  <div className="text-sm text-gray-500">
                                    Stock: {request.product.availableStock}/{request.product.totalStock}
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.shop.name}</div>
                                  <div className="text-sm text-gray-500">{request.shop.location}</div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.warehouse.name}</div>
                                  <div className="text-sm text-gray-500">{request.warehouse.location}</div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <span className="font-medium">{request.quantity}</span>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.requestedByUser.fullName}</div>
                                  <div className="text-sm text-gray-500">{request.requestedByUser.username}</div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="text-sm">
                                  {new Date(request.requestedAt).toLocaleDateString()}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedRequest(request)
                                      setIsReviewModalOpen(true)
                                    }}
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleApproveRequest(request.id)}
                                    className="text-green-600 hover:text-green-700"
                                  >
                                    <Check className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleRejectRequest(request.id)}
                                    className="text-red-600 hover:text-red-700"
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-600">
                          Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalCount)} of {totalCount} requests
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={currentPage === 1}
                          >
                            <ChevronLeft className="h-4 w-4" />
                            Previous
                          </Button>
                          <span className="text-sm">
                            Page {currentPage} of {totalPages}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            disabled={currentPage === totalPages}
                          >
                            Next
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Pending Requests</h3>
                    <p className="text-gray-600">All assignment requests have been reviewed.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* All Requests Tab - Admin/CEO only */}
        {canReviewRequests && (
          <TabsContent value="all">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>All Requests</CardTitle>
                    <CardDescription>
                      View all product assignment requests with filters
                    </CardDescription>
                  </div>
                  <Button onClick={fetchAllRequests} variant="outline" size="sm">
                    <Search className="h-4 w-4 mr-2" />
                    Refresh
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {/* Filters */}
                <div className="flex flex-wrap gap-4 mb-6">
                  <div className="flex-1 min-w-64">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <Input
                        placeholder="Search requests..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="APPROVED">Approved</SelectItem>
                      <SelectItem value="REJECTED">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={warehouseFilter} onValueChange={setWarehouseFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filter by warehouse" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Warehouses</SelectItem>
                      {managedWarehouses.map((warehouse) => (
                        <SelectItem key={warehouse.id} value={warehouse.id}>
                          {warehouse.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={shopFilter} onValueChange={setShopFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filter by shop" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Shops</SelectItem>
                      {shops.map((shop) => (
                        <SelectItem key={shop.id} value={shop.id}>
                          {shop.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                    <span className="ml-2 text-gray-600">Loading requests...</span>
                  </div>
                ) : requests.length > 0 ? (
                  <div className="space-y-4">
                    {/* Requests Table */}
                    <div className="border rounded-lg overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Product</TableHead>
                            <TableHead>Shop</TableHead>
                            <TableHead>Warehouse</TableHead>
                            <TableHead>Quantity</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Requested By</TableHead>
                            <TableHead>Requested</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {requests.map((request) => (
                            <TableRow key={request.id}>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.product.name}</div>
                                  <div className="text-sm text-gray-500">₦{request.product.price.toLocaleString()}</div>
                                  <div className="text-sm text-gray-500">
                                    Stock: {request.product.availableStock}/{request.product.totalStock}
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.shop.name}</div>
                                  <div className="text-sm text-gray-500">{request.shop.location}</div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.warehouse.name}</div>
                                  <div className="text-sm text-gray-500">{request.warehouse.location}</div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <span className="font-medium">{request.quantity}</span>
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant={
                                    request.status === "APPROVED" ? "default" :
                                    request.status === "REJECTED" ? "destructive" :
                                    "secondary"
                                  }
                                >
                                  {request.status}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-medium">{request.requestedByUser.fullName}</div>
                                  <div className="text-sm text-gray-500">{request.requestedByUser.username}</div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="text-sm">
                                  {new Date(request.requestedAt).toLocaleDateString()}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedRequest(request)
                                      setIsReviewModalOpen(true)
                                    }}
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                  {request.status === "PENDING" && (
                                    <>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleApproveRequest(request.id)}
                                        className="text-green-600 hover:text-green-700"
                                      >
                                        <Check className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleRejectRequest(request.id)}
                                        className="text-red-600 hover:text-red-700"
                                      >
                                        <X className="h-4 w-4" />
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-600">
                          Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalCount)} of {totalCount} requests
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={currentPage === 1}
                          >
                            <ChevronLeft className="h-4 w-4" />
                            Previous
                          </Button>
                          <span className="text-sm">
                            Page {currentPage} of {totalPages}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            disabled={currentPage === totalPages}
                          >
                            Next
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Requests Found</h3>
                    <p className="text-gray-600">
                      {searchTerm || statusFilter !== "all" || warehouseFilter !== "all" || shopFilter !== "all"
                        ? "Try adjusting your filters to see more requests."
                        : "No assignment requests have been created yet."
                      }
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Create Request Tab - WarehouseKeeper only */}
        {isWarehouseKeeper && (
          <TabsContent value="create">
            <Card>
              <CardHeader>
                <CardTitle>Create Assignment Request</CardTitle>
                <CardDescription>
                  Request to assign products from your managed warehouses to shops
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Managed Warehouses Summary */}
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <h4 className="font-medium text-blue-900 mb-2">Your Managed Warehouses</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {managedWarehouses.map((warehouse) => (
                        <div key={warehouse.id} className="bg-white p-3 rounded border">
                          <h5 className="font-medium text-gray-900">{warehouse.name}</h5>
                          <p className="text-sm text-gray-600">{warehouse.location}</p>
                          {warehouse._count && (
                            <p className="text-xs text-gray-500 mt-1">
                              {warehouse._count.products} products
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                    {managedWarehouses.length === 0 && (
                      <p className="text-blue-700">No warehouses assigned. Contact admin to assign warehouses.</p>
                    )}
                  </div>

                  {/* Debug Information - Development Only */}
                  {process.env.NODE_ENV === 'development' && (
                    <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg text-xs">
                      <details>
                        <summary className="cursor-pointer font-medium text-yellow-800">API Debug Info (Dev Only)</summary>
                        <div className="mt-2 space-y-1 text-yellow-700">
                          <div><strong>API Base:</strong> {api.base || api.baseURL}</div>
                          <div><strong>Warehouses API:</strong> {api.warehouses?.list || 'Not defined'}</div>
                          <div><strong>Selected Warehouse:</strong> {newRequest.warehouseId || 'None'}</div>
                          <div><strong>Products Count:</strong> {products.length}</div>
                          <div><strong>Loading State:</strong> {loading ? 'Loading...' : 'Idle'}</div>
                          {newRequest.warehouseId && (
                            <div><strong>Endpoints to try:</strong>
                              <ul className="ml-4 mt-1 text-xs">
                                <li>• <strong>Primary:</strong> {api.warehouses.products.byWarehouse(newRequest.warehouseId)}</li>
                                <li>• <strong>Fallback 1:</strong> {api.baseURL}/warehouses/{newRequest.warehouseId}/products</li>
                                <li>• <strong>Fallback 2:</strong> {api.baseURL}/products?warehouseId={newRequest.warehouseId}</li>
                                <li>• <strong>Fallback 3:</strong> {api.warehouses.list}/{newRequest.warehouseId}/products</li>
                              </ul>
                            </div>
                          )}
                          <div className="mt-2 p-2 bg-yellow-100 rounded text-xs">
                            <strong>Expected Response Structure:</strong><br/>
                            <code>data.status = true</code><br/>
                            <code>data.data.data = [products array]</code><br/>
                            <code>data.data.warehouse = warehouse info</code><br/>
                            <code>data.data.summary = stock summary</code>
                          </div>
                        </div>
                      </details>
                    </div>
                  )}

                  {/* Request Form */}
                  {managedWarehouses.length > 0 && (
                    <form onSubmit={handleCreateRequest} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Warehouse Selection */}
                        <div>
                          <Label htmlFor="warehouseId">Warehouse *</Label>
                          <Select
                            value={newRequest.warehouseId}
                            onValueChange={(value) => {
                              setNewRequest(prev => ({ ...prev, warehouseId: value, productId: "" }))
                              fetchWarehouseProducts(value)
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select Warehouse" />
                            </SelectTrigger>
                            <SelectContent>
                              {managedWarehouses.map((warehouse) => (
                                <SelectItem key={warehouse.id} value={warehouse.id}>
                                  {warehouse.name} - {warehouse.location}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Shop Selection */}
                        <div>
                          <Label htmlFor="shopId">Shop *</Label>
                          <Select
                            value={newRequest.shopId}
                            onValueChange={(value) => setNewRequest(prev => ({ ...prev, shopId: value }))}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select Shop" />
                            </SelectTrigger>
                            <SelectContent>
                              {shops.map((shop) => (
                                <SelectItem key={shop.id} value={shop.id}>
                                  {shop.name} - {shop.location}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* Product Selection */}
                      <div>
                        <Label htmlFor="productId">Product *</Label>
                        <Select
                          value={newRequest.productId}
                          onValueChange={(value) => setNewRequest(prev => ({ ...prev, productId: value }))}
                          disabled={!newRequest.warehouseId || loading}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={
                              loading ? "Loading products..." :
                              !newRequest.warehouseId ? "Select warehouse first" :
                              products.length === 0 ? "No products available" :
                              "Select Product"
                            } />
                          </SelectTrigger>
                          <SelectContent>
                            {loading ? (
                              <div className="flex items-center justify-center py-4">
                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                <span className="text-sm text-gray-600">Loading products...</span>
                              </div>
                            ) : products.length > 0 ? (
                              products.map((product) => (
                                <SelectItem key={product.id} value={product.id}>
                                  <div className="flex items-center justify-between w-full">
                                    <span>{product.name}</span>
                                    <span className="text-sm text-gray-500 ml-2">
                                      Stock: {product.availableStock}/{product.totalStock}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))
                            ) : newRequest.warehouseId ? (
                              <div className="flex items-center justify-center py-4 text-gray-500">
                                <Package className="h-4 w-4 mr-2" />
                                <span className="text-sm">No products found in this warehouse</span>
                              </div>
                            ) : null}
                          </SelectContent>
                        </Select>

                        {/* Product loading indicator */}
                        {loading && newRequest.warehouseId && (
                          <div className="mt-2 flex items-center text-sm text-blue-600">
                            <Loader2 className="h-3 w-3 animate-spin mr-1" />
                            Fetching products from selected warehouse...
                          </div>
                        )}

                        {/* No products message */}
                        {!loading && newRequest.warehouseId && products.length === 0 && (
                          <div className="mt-2 text-sm text-amber-600 bg-amber-50 p-2 rounded">
                            ⚠️ No products available in the selected warehouse. Contact admin to add products.
                          </div>
                        )}

                        {/* Products count */}
                        {!loading && newRequest.warehouseId && products.length > 0 && (
                          <div className="mt-2 text-sm text-green-600">
                            ✅ {products.length} product{products.length !== 1 ? 's' : ''} available in this warehouse
                          </div>
                        )}
                      </div>

                      {/* Quantity */}
                      <div>
                        <Label htmlFor="quantity">Quantity *</Label>
                        <Input
                          id="quantity"
                          type="number"
                          min="1"
                          value={newRequest.quantity}
                          onChange={(e) => setNewRequest(prev => ({ ...prev, quantity: e.target.value }))}
                          placeholder="Enter quantity to assign"
                        />
                        {newRequest.productId && (
                          <p className="text-sm text-gray-500 mt-1">
                            Available stock: {products.find(p => p.id === newRequest.productId)?.availableStock || 0}
                          </p>
                        )}
                      </div>

                      {/* Reason */}
                      <div>
                        <Label htmlFor="reason">Reason for Request *</Label>
                        <Textarea
                          id="reason"
                          value={newRequest.reason}
                          onChange={(e) => setNewRequest(prev => ({ ...prev, reason: e.target.value }))}
                          placeholder="Explain why this assignment is needed..."
                          rows={3}
                        />
                      </div>

                      {/* Submit Button */}
                      <div className="flex gap-2">
                        <Button
                          type="submit"
                          disabled={loading || !newRequest.productId || !newRequest.shopId || !newRequest.warehouseId || !newRequest.quantity || !newRequest.reason}
                        >
                          {loading ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin mr-2" />
                              Creating Request...
                            </>
                          ) : (
                            <>
                              <Plus className="h-4 w-4 mr-2" />
                              Create Request
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={resetForm}
                        >
                          Reset Form
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Request Details Modal */}
      <Dialog open={isReviewModalOpen} onOpenChange={setIsReviewModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Request Details</DialogTitle>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-6">
              {/* Request Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Product</h4>
                  <div className="bg-gray-50 p-3 rounded">
                    <div className="font-medium">{selectedRequest.product.name}</div>
                    <div className="text-sm text-gray-600">Price: ₦{selectedRequest.product.price.toLocaleString()}</div>
                    <div className="text-sm text-gray-600">
                      Stock: {selectedRequest.product.availableStock}/{selectedRequest.product.totalStock}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Assignment Details</h4>
                  <div className="bg-gray-50 p-3 rounded">
                    <div className="text-sm">
                      <div><strong>Quantity:</strong> {selectedRequest.quantity}</div>
                      <div><strong>Status:</strong>
                        <Badge className="ml-2" variant={
                          selectedRequest.status === "APPROVED" ? "default" :
                          selectedRequest.status === "REJECTED" ? "destructive" :
                          "secondary"
                        }>
                          {selectedRequest.status}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Shop</h4>
                  <div className="bg-gray-50 p-3 rounded">
                    <div className="font-medium">{selectedRequest.shop.name}</div>
                    <div className="text-sm text-gray-600">{selectedRequest.shop.location}</div>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Warehouse</h4>
                  <div className="bg-gray-50 p-3 rounded">
                    <div className="font-medium">{selectedRequest.warehouse.name}</div>
                    <div className="text-sm text-gray-600">{selectedRequest.warehouse.location}</div>
                  </div>
                </div>
              </div>

              {/* Reason */}
              <div>
                <h4 className="font-medium text-gray-900 mb-2">Reason for Request</h4>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-sm">{selectedRequest.reason}</p>
                </div>
              </div>

              {/* Timeline */}
              <div>
                <h4 className="font-medium text-gray-900 mb-2">Timeline</h4>
                <div className="bg-gray-50 p-3 rounded space-y-2">
                  <div className="text-sm">
                    <strong>Requested:</strong> {new Date(selectedRequest.requestedAt).toLocaleString()}
                  </div>
                  <div className="text-sm">
                    <strong>Requested by:</strong> {selectedRequest.requestedByUser.fullName} ({selectedRequest.requestedByUser.username})
                  </div>
                  {selectedRequest.reviewedAt && (
                    <>
                      <div className="text-sm">
                        <strong>Reviewed:</strong> {new Date(selectedRequest.reviewedAt).toLocaleString()}
                      </div>
                      {selectedRequest.reviewedByUser && (
                        <div className="text-sm">
                          <strong>Reviewed by:</strong> {selectedRequest.reviewedByUser.fullName} ({selectedRequest.reviewedByUser.username})
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Review Notes */}
              {selectedRequest.reviewNotes && (
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Review Notes</h4>
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-sm">{selectedRequest.reviewNotes}</p>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setIsReviewModalOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default ProductAssignmentRequests
