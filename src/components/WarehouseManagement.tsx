"use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { Warehouse, Plus, Edit, Users, MapPin, Calendar, User, Search, ChevronLeft, ChevronRight, Loader2, Eye, Package } from "lucide-react"
import { toast } from "sonner"
import { api, getAuthHeaders } from "@/lib/api"
import type { Warehouse as WarehouseType, User as UserType } from "@/pages/Dashboard"

interface WarehouseManagementProps {
  warehouses: WarehouseType[]
  users: UserType[]
  currentUser: UserType
  onAddWarehouse: (warehouseData: Omit<WarehouseType, "id" | "createdAt">) => void
  onUpdateWarehouse: (warehouseId: string, updates: Partial<WarehouseType>) => void
}

const WarehouseManagement = ({
  warehouses,
  users,
  currentUser,
  onAddWarehouse,
  onUpdateWarehouse,
}: WarehouseManagementProps) => {
  const [isAddWarehouseOpen, setIsAddWarehouseOpen] = useState(false)
  const [editingWarehouse, setEditingWarehouse] = useState<WarehouseType | null>(null)
  const [originalWarehouse, setOriginalWarehouse] = useState<WarehouseType | null>(null)
  const [isEditWarehouseOpen, setIsEditWarehouseOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [searchLocal, setSearchLocal] = useState("")

  // Products modal state
  const [isProductsModalOpen, setIsProductsModalOpen] = useState(false)
  const [selectedWarehouse, setSelectedWarehouse] = useState<WarehouseType | null>(null)
  const [warehouseProducts, setWarehouseProducts] = useState<any[]>([])
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [productSearchTerm, setProductSearchTerm] = useState("")

  const [newWarehouse, setNewWarehouse] = useState({
    name: "",
    location: "",
    description: "",
    managerId: "",
    isActive: true,
  })

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [totalWarehouses, setTotalWarehouses] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loadingWarehouses, setLoadingWarehouses] = useState(false)

  // Debounce search
  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchTerm !== searchLocal) {
        setSearchTerm(searchLocal)
        setCurrentPage(1)
      }
    }, 400)
    return () => clearTimeout(handle)
  }, [searchLocal])

  // Reset page when search changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm])

  // Filter warehouses based on search
  const filteredWarehouses = warehouses.filter(warehouse => {
    if (!searchTerm) return true
    return warehouse.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
           warehouse.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
           warehouse.description?.toLowerCase().includes(searchTerm.toLowerCase())
  })

  // Paginate filtered warehouses
  const paginatedWarehouses = filteredWarehouses.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )

  // Update totals when warehouses change
  useEffect(() => {
    setTotalWarehouses(filteredWarehouses.length)
    setTotalPages(Math.max(1, Math.ceil(filteredWarehouses.length / pageSize)))
  }, [filteredWarehouses, pageSize])

  const availableManagers = users.filter((user) => ["Admin", "WarehouseKeeper"].includes(user.role) && user.isActive)

  const handleAddWarehouse = () => {
    if (!newWarehouse.name.trim() || !newWarehouse.location.trim()) {
      toast.error("Please fill in all required fields")
      return
    }

    onAddWarehouse({
      ...newWarehouse,
      name: newWarehouse.name.trim(),
      location: newWarehouse.location.trim(),
      description: newWarehouse.description.trim(),
      managerId: newWarehouse.managerId || undefined,
      createdBy: currentUser.username,
    })

    setNewWarehouse({
      name: "",
      location: "",
      description: "",
      managerId: "",
      isActive: true,
    })
    setIsAddWarehouseOpen(false)
  }

  const handleEditWarehouse = (warehouse: WarehouseType) => {
    // Store both the original and editable copies
    setOriginalWarehouse({ ...warehouse })
    setEditingWarehouse({ ...warehouse })
    setIsEditWarehouseOpen(true)
  }

  const handleUpdateWarehouse = () => {
    if (!editingWarehouse || !originalWarehouse) return

    // Compare fields and build payload with only modified fields
    const modifiedFields: Partial<WarehouseType> = {}
    const fieldsToCheck = ['name', 'location', 'description', 'managerId', 'isActive'] as const

    for (const field of fieldsToCheck) {
      const newValue = editingWarehouse[field]
      const originalValue = originalWarehouse[field]

      // Handle different field types with proper comparison
      if (field === 'description') {
        const newDesc = newValue?.trim() || undefined
        const originalDesc = originalValue?.trim() || undefined
        if (newDesc !== originalDesc) {
          modifiedFields[field] = newDesc
        }
      } else if (field === 'managerId') {
        const newManagerId = newValue === "none" || !newValue ? undefined : newValue
        const originalManagerId = originalValue || undefined
        if (newManagerId !== originalManagerId) {
          modifiedFields[field] = newManagerId
        }
      } else if (field === 'name' || field === 'location') {
        const newVal = (newValue as string)?.trim()
        const originalVal = (originalValue as string)?.trim()
        if (newVal !== originalVal) {
          modifiedFields[field] = newVal
        }
      } else if (field === 'isActive') {
        if (newValue !== originalValue) {
          modifiedFields[field] = newValue
        }
      }
    }

    // Log what fields are being updated for debugging
    console.log('WarehouseManagement - Modified fields:', {
      warehouseId: editingWarehouse.id,
      modifiedFields,
      originalWarehouse: {
        name: originalWarehouse.name,
        location: originalWarehouse.location,
        description: originalWarehouse.description,
        managerId: originalWarehouse.managerId,
        isActive: originalWarehouse.isActive
      },
      editingWarehouse: {
        name: editingWarehouse.name,
        location: editingWarehouse.location,
        description: editingWarehouse.description,
        managerId: editingWarehouse.managerId,
        isActive: editingWarehouse.isActive
      }
    })

    // Only send modified fields to parent component
    onUpdateWarehouse(editingWarehouse.id, modifiedFields)

    // Reset state
    setEditingWarehouse(null)
    setOriginalWarehouse(null)
    setIsEditWarehouseOpen(false)
  }

  const handleToggleWarehouseStatus = (warehouseId: string, isActive: boolean) => {
    onUpdateWarehouse(warehouseId, { isActive })
    toast.success(`Warehouse ${isActive ? "activated" : "deactivated"} successfully`)
  }

  // Warehouse products functions
  const handleViewProducts = async (warehouse: WarehouseType) => {
    setSelectedWarehouse(warehouse)
    setIsProductsModalOpen(true)
    setProductSearchTerm("")
    await fetchWarehouseProducts(warehouse.id)
  }

  const fetchWarehouseProducts = async (warehouseId: string) => {
    try {
      setLoadingProducts(true)
      const res = await fetch(`${api.warehouses.products.byWarehouse(warehouseId)}?all=true`, {
        method: "GET",
        headers: getAuthHeaders(),
      })

      if (!res.ok) {
        throw new Error("Failed to fetch warehouse products")
      }

      const response = await res.json()
      if (response.status && response.data) {
        const products = Array.isArray(response.data) ? response.data : []
        setWarehouseProducts(products)
      } else {
        setWarehouseProducts([])
      }
    } catch (err: any) {
      console.error("Error fetching warehouse products:", err)
      toast.error(err.message || "Failed to fetch warehouse products")
      setWarehouseProducts([])
    } finally {
      setLoadingProducts(false)
    }
  }

  const getWarehouseStats = (warehouseId: string) => {
    const warehouseUsers = users.filter((user) => user.warehouseId === warehouseId)
    return {
      totalUsers: warehouseUsers.length,
      warehousekeepers: warehouseUsers.filter((u) => u.role === "Warehousekeeper").length,
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Warehouse Management</h2>
          <p className="text-gray-600">Manage warehouses and their assignments</p>
        </div>
        <Dialog open={isAddWarehouseOpen} onOpenChange={setIsAddWarehouseOpen}>
          <DialogTrigger asChild>
            <Button className="bg-teal-600 hover:bg-teal-700">
              <Plus className="h-4 w-4 mr-2" />
              Add Warehouse
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Warehouse</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="warehouseName">Warehouse Name *</Label>
                <Input
                  id="warehouseName"
                  value={newWarehouse.name}
                  onChange={(e) => setNewWarehouse((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Central Warehouse"
                />
              </div>
              <div>
                <Label htmlFor="warehouseLocation">Location *</Label>
                <Input
                  id="warehouseLocation"
                  value={newWarehouse.location}
                  onChange={(e) => setNewWarehouse((prev) => ({ ...prev, location: e.target.value }))}
                  placeholder="Ikeja, Lagos"
                />
              </div>
              <div>
                <Label htmlFor="warehouseDescription">Description</Label>
                <Textarea
                  id="warehouseDescription"
                  value={newWarehouse.description}
                  onChange={(e) => setNewWarehouse((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Brief description of the warehouse"
                  rows={3}
                />
              </div>
              <div>
                <Label htmlFor="managerId">Warehouse Manager</Label>
                <Select
                  value={newWarehouse.managerId}
                  onValueChange={(value) => setNewWarehouse((prev) => ({ ...prev, managerId: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Manager (Optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Manager</SelectItem>
                    {availableManagers.map((manager) => (
                      <SelectItem key={manager.id} value={manager.id}>
                        {manager.fullName} ({manager.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="isActive"
                  checked={newWarehouse.isActive}
                  onCheckedChange={(checked) => setNewWarehouse((prev) => ({ ...prev, isActive: checked }))}
                />
                <Label htmlFor="isActive">Active Warehouse</Label>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setIsAddWarehouseOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleAddWarehouse}>Add Warehouse</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Warehouses</p>
                <p className="text-2xl font-bold">{warehouses.length}</p>
              </div>
              <Warehouse className="h-8 w-8 text-teal-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Warehouses</p>
                <p className="text-2xl font-bold text-green-600">{warehouses.filter((w) => w.isActive).length}</p>
              </div>
              <Warehouse className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">With Managers</p>
                <p className="text-2xl font-bold text-purple-600">{warehouses.filter((w) => w.managerId).length}</p>
              </div>
              <User className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Staff</p>
                <p className="text-2xl font-bold text-orange-600">{users.filter((u) => u.warehouseId).length}</p>
              </div>
              <Users className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search warehouses..."
              value={searchLocal}
              onChange={(e) => setSearchLocal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setSearchTerm(searchLocal)
                  setCurrentPage(1)
                }
              }}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Warehouses Table */}
      <Card>
        <CardHeader>
          <CardTitle>Warehouses ({totalWarehouses || warehouses.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Warehouse Details</TableHead>
                  <TableHead>Manager</TableHead>
                  <TableHead>Staff Count</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingWarehouses ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <div className="flex items-center justify-center">
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Loading warehouses...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : paginatedWarehouses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                      {searchTerm ? "No warehouses found matching your search" : "No warehouses found"}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedWarehouses.map((warehouse) => {
                    const stats = getWarehouseStats(warehouse.id)
                    const manager = warehouse.managerId ? users.find((u) => u.id === warehouse.managerId) : null

                    return (
                      <TableRow key={warehouse.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium flex items-center gap-2">
                              <Warehouse className="h-4 w-4 text-teal-500" />
                              {warehouse.name}
                            </div>
                            <div className="text-sm text-gray-500 flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {warehouse.location}
                            </div>
                            {warehouse.description && (
                              <div className="text-xs text-gray-400 mt-1">{warehouse.description}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {manager ? (
                            <div>
                              <div className="font-medium">{manager.fullName}</div>
                              <div className="text-sm text-gray-500">{manager.role}</div>
                            </div>
                          ) : (
                            <span className="text-gray-400">No Manager</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="text-sm font-medium">Total: {stats.totalUsers}</div>
                            <div className="text-xs text-gray-500">Warehousekeepers: {stats.warehousekeepers}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={warehouse.isActive}
                              onCheckedChange={(checked) => handleToggleWarehouseStatus(warehouse.id, checked)}
                            />
                            <span className={warehouse.isActive ? "text-green-600" : "text-red-600"}>
                              {warehouse.isActive ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            <div className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {warehouse.createdAt.toLocaleDateString()}
                            </div>
                            <div className="text-gray-500">by {warehouse.createdBy}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewProducts(warehouse)}
                              title="View Products"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditWarehouse(warehouse)}
                              title="Edit Warehouse"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Controls */}
          {totalWarehouses > 0 && (
            <div className="mt-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <span>Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalWarehouses)} of {totalWarehouses} warehouses</span>
              </div>
              
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">Rows per page:</span>
                  <Select value={pageSize.toString()} onValueChange={(value) => {
                    setPageSize(parseInt(value))
                    setCurrentPage(1)
                  }}>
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
                </div>
                
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1 || loadingWarehouses}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      const page = i + 1
                      return (
                        <Button
                          key={page}
                          variant={currentPage === page ? "default" : "outline"}
                          size="sm"
                          onClick={() => setCurrentPage(page)}
                          disabled={loadingWarehouses}
                          className="w-8 h-8 p-0"
                        >
                          {page}
                        </Button>
                      )
                    })}
                  </div>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages || loadingWarehouses}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Warehouse Dialog */}
      <Dialog open={isEditWarehouseOpen} onOpenChange={setIsEditWarehouseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Warehouse</DialogTitle>
          </DialogHeader>
          {editingWarehouse && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="editWarehouseName">Warehouse Name</Label>
                <Input
                  id="editWarehouseName"
                  value={editingWarehouse.name}
                  onChange={(e) => setEditingWarehouse((prev) => (prev ? { ...prev, name: e.target.value } : null))}
                />
              </div>
              <div>
                <Label htmlFor="editWarehouseLocation">Location</Label>
                <Input
                  id="editWarehouseLocation"
                  value={editingWarehouse.location}
                  onChange={(e) => setEditingWarehouse((prev) => (prev ? { ...prev, location: e.target.value } : null))}
                />
              </div>
              <div>
                <Label htmlFor="editWarehouseDescription">Description</Label>
                <Textarea
                  id="editWarehouseDescription"
                  value={editingWarehouse.description || ""}
                  onChange={(e) =>
                    setEditingWarehouse((prev) => (prev ? { ...prev, description: e.target.value } : null))
                  }
                  rows={3}
                />
              </div>
              <div>
                <Label htmlFor="editManagerId">Warehouse Manager</Label>
                <Select
                  value={editingWarehouse.managerId || "none"}
                  onValueChange={(value) =>
                    setEditingWarehouse((prev) => (prev ? { ...prev, managerId: value || undefined } : null))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Manager" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Manager</SelectItem>
                    {availableManagers.map((manager) => (
                      <SelectItem key={manager.id} value={manager.id}>
                        {manager.fullName} ({manager.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="editIsActive"
                  checked={editingWarehouse.isActive}
                  onCheckedChange={(checked) =>
                    setEditingWarehouse((prev) => (prev ? { ...prev, isActive: checked } : null))
                  }
                />
                <Label htmlFor="editIsActive">Active Warehouse</Label>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => {
                  setIsEditWarehouseOpen(false)
                  setEditingWarehouse(null)
                  setOriginalWarehouse(null)
                }}>
                  Cancel
                </Button>
                <Button onClick={handleUpdateWarehouse}>Update Warehouse</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Warehouse Products Modal */}
      <Dialog open={isProductsModalOpen} onOpenChange={setIsProductsModalOpen}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-blue-600" />
              Products in {selectedWarehouse?.name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search products..."
                value={productSearchTerm}
                onChange={(e) => setProductSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Products Table */}
            <div className="border rounded-lg overflow-hidden max-h-96 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Total Stock</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadingProducts ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8">
                        <div className="flex items-center justify-center">
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Loading products...
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : warehouseProducts.filter(product =>
                    product.product?.name?.toLowerCase().includes(productSearchTerm.toLowerCase()) ||
                    product.product?.category?.toLowerCase().includes(productSearchTerm.toLowerCase())
                  ).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                        {productSearchTerm ? "No products found matching your search" : "No products found in this warehouse"}
                      </TableCell>
                    </TableRow>
                  ) : (
                    warehouseProducts
                      .filter(product =>
                        product.product?.name?.toLowerCase().includes(productSearchTerm.toLowerCase()) ||
                        product.product?.category?.toLowerCase().includes(productSearchTerm.toLowerCase())
                      )
                      .map((item) => (
                        <TableRow key={`${item.warehouseId}-${item.productId}`}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <img
                                src={item.product?.image || "/logo.png"}
                                alt={item.product?.name || "Product"}
                                className="w-10 h-10 object-cover rounded"
                                onError={(e) => {
                                  e.currentTarget.onerror = null
                                  e.currentTarget.src = "/logo.png"
                                }}
                              />
                              <div>
                                <div className="font-medium">{item.product?.name || "Unknown Product"}</div>
                                <div className="text-sm text-gray-500">{item.product?.description || ""}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{item.product?.category || "No Category"}</Badge>
                          </TableCell>
                          <TableCell className="font-medium text-green-600">
                            ₦{item.product?.price?.toLocaleString() || "0"}
                          </TableCell>
                          <TableCell className="font-medium">{item.quantity?.toLocaleString() || "0"}</TableCell>
                          <TableCell className="text-teal-600 font-medium">
                            {item.availableQuantity?.toLocaleString() || "0"}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                // TODO: Implement assign to shop functionality
                                toast.info("Assign to shop functionality coming soon")
                              }}
                              disabled={!item.availableQuantity || item.availableQuantity <= 0}
                            >
                              Assign to Shop
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default WarehouseManagement
